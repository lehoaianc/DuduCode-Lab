/**
 * Static Hardware-Software Co-Design Analyzer.
 *
 * Walks the parsed AST before execution to verify that every robot API call
 * is unlocked by the installed hardware config, every call has valid arity
 * and statically verifiable argument types, and reports structured i18n issues.
 *
 * Pure TypeScript: no React, DOM or Three.js imports.
 */
import { EngineError, type EngineErrorKey, type ErrorParams } from './errors';
import {
  BUILTIN_FUNCTIONS,
  parse,
  type Expr,
  type Program,
  type Stmt,
} from './interpreter';
import {
  API_SPECS,
  computeRobotStats,
  isHardwareApi,
  isRobotApi,
  providersOf,
  validateManipulatorPairing,
  type PartId,
  type RobotApi,
  type RobotConfig,
  type ValueTypeName,
} from './robotCatalog';

export interface PreFlightIssue {
  readonly key: EngineErrorKey;
  readonly line: number;
  readonly column: number;
  readonly api?: string;
  readonly missingPartId?: PartId;
  readonly candidatePartIds?: readonly PartId[];
  readonly params: ErrorParams;
}

export interface PreFlightResult {
  readonly ok: boolean;
  readonly errors: readonly PreFlightIssue[];
  readonly usedApis: readonly RobotApi[];
}

function inferStaticType(expr: Expr): ValueTypeName | null {
  switch (expr.type) {
    case 'Number':
      return 'number';
    case 'String':
      return 'string';
    case 'Boolean':
      return 'boolean';
    case 'None':
      return 'none';
    case 'Logical':
      return 'boolean';
    case 'Unary':
      return expr.op === 'not' ? 'boolean' : inferStaticType(expr.operand);
    case 'Binary':
      if (expr.op === '<' || expr.op === '<=' || expr.op === '>' || expr.op === '>=' || expr.op === '==' || expr.op === '!=') {
        return 'boolean';
      }
      if (expr.op === '+' || expr.op === '-' || expr.op === '*' || expr.op === '/') {
        const left = inferStaticType(expr.left);
        const right = inferStaticType(expr.right);
        if (left === 'number' && right === 'number') return 'number';
        if (expr.op === '+' && left === 'string' && right === 'string') return 'string';
        return null;
      }
      return null;
    case 'Call':
      if (isRobotApi(expr.callee)) return API_SPECS[expr.callee].returns;
      if (expr.callee in BUILTIN_FUNCTIONS) return BUILTIN_FUNCTIONS[expr.callee].returns;
      return null;
    case 'Name':
      return null;
  }
}

export function checkPreFlight(program: Program, config: RobotConfig): PreFlightResult {
  const stats = computeRobotStats(config);
  const unlocked = new Set<string>(stats.unlockedAPIs);
  const errors: PreFlightIssue[] = [];
  const usedApiSet = new Set<RobotApi>();

  const pairing = validateManipulatorPairing(config);
  if (!pairing.valid) {
    errors.push({
      key: 'errors.preflight.incompatiblePairing',
      line: 1,
      column: 1,
      params: {
        front: config.frontTool,
        top: config.topTool,
        reason: pairing.reason ?? 'incompatible',
      },
    });
  }

  const checkArgTypes = (
    callee: string,
    args: readonly Expr[],
    expectedTypes: readonly ('number' | 'string' | 'any')[],
  ) => {
    args.forEach((arg, idx) => {
      const expected = expectedTypes[Math.min(idx, expectedTypes.length - 1)];
      if (!expected || expected === 'any') return;
      const actual = inferStaticType(arg);
      if (actual !== null && actual !== expected) {
        errors.push({
          key: 'errors.preflight.wrongArgType',
          line: arg.line,
          column: arg.column,
          api: callee,
          params: { api: callee, expected, actual },
        });
      }
    });
  };

  const visitExpr = (expr: Expr): void => {
    switch (expr.type) {
      case 'Unary':
        visitExpr(expr.operand);
        return;
      case 'Binary':
      case 'Logical':
        visitExpr(expr.left);
        visitExpr(expr.right);
        return;
      case 'Call': {
        for (const arg of expr.args) visitExpr(arg);

        if (isRobotApi(expr.callee)) {
          usedApiSet.add(expr.callee);
          const spec = API_SPECS[expr.callee];
          const minArgs = spec.minArgs ?? spec.argTypes.length;
          const maxArgs = spec.argTypes.length;
          if (expr.args.length < minArgs || expr.args.length > maxArgs) {
            errors.push({
              key: 'errors.preflight.wrongArgCount',
              line: expr.line,
              column: expr.column,
              api: expr.callee,
              params: { api: expr.callee, expected: maxArgs, received: expr.args.length },
            });
          } else {
            checkArgTypes(expr.callee, expr.args, spec.argTypes);
          }

          if (isHardwareApi(expr.callee) && !unlocked.has(expr.callee)) {
            const candidates = providersOf(expr.callee);
            const blockedByCatapult =
              expr.callee === 'intake.reverse' &&
              config.frontTool === 'roller_intake' &&
              config.topTool === 'catapult_launcher';
            const missingPartId = blockedByCatapult ? undefined : candidates[0];
            errors.push({
              key: 'errors.preflight.missingPart',
              line: expr.line,
              column: expr.column,
              api: expr.callee,
              missingPartId,
              candidatePartIds: blockedByCatapult ? [] : candidates,
              params: { api: expr.callee, part: candidates[0] ?? '' },
            });
          }
          return;
        }

        if (expr.callee in BUILTIN_FUNCTIONS) {
          const spec = BUILTIN_FUNCTIONS[expr.callee];
          if (expr.args.length < spec.minArgs || expr.args.length > spec.maxArgs) {
            errors.push({
              key: 'errors.preflight.wrongArgCount',
              line: expr.line,
              column: expr.column,
              api: expr.callee,
              params: { api: expr.callee, expected: spec.minArgs, received: expr.args.length },
            });
          } else {
            checkArgTypes(expr.callee, expr.args, spec.argTypes);
          }
          return;
        }

        const key: EngineErrorKey = expr.callee.includes('.')
          ? 'errors.preflight.unknownApi'
          : 'errors.preflight.unknownFunction';
        errors.push({
          key,
          line: expr.line,
          column: expr.column,
          api: expr.callee,
          params: { name: expr.callee },
        });
        return;
      }
      default:
        return;
    }
  };

  const visitBlock = (stmts: readonly Stmt[]): void => {
    for (const stmt of stmts) {
      switch (stmt.type) {
        case 'Assign':
          visitExpr(stmt.value);
          break;
        case 'Expr':
          visitExpr(stmt.expr);
          break;
        case 'If':
          for (const branch of stmt.branches) {
            visitExpr(branch.test);
            visitBlock(branch.body);
          }
          visitBlock(stmt.orelse);
          break;
        case 'While':
          visitExpr(stmt.test);
          visitBlock(stmt.body);
          break;
        case 'ForRange':
          visitExpr(stmt.start);
          visitExpr(stmt.stop);
          visitExpr(stmt.step);
          visitBlock(stmt.body);
          break;
        case 'FunctionDef':
          visitBlock(stmt.body);
          break;
        case 'Pass':
        case 'Break':
        case 'Continue':
          break;
      }
    }
  };

  visitBlock(program.body);
  if (program.onLoop && !program.body.includes(program.onLoop)) {
    visitBlock(program.onLoop.body);
  }

  errors.sort((a, b) => a.line - b.line || a.column - b.column);
  const seen = new Set<string>();
  const uniqueErrors: PreFlightIssue[] = [];
  for (const err of errors) {
    const signature = `${err.key}|${err.line}|${err.column}|${err.api ?? ''}|${JSON.stringify(err.params)}`;
    if (!seen.has(signature)) {
      seen.add(signature);
      uniqueErrors.push(err);
    }
  }

  return {
    ok: uniqueErrors.length === 0,
    errors: uniqueErrors,
    usedApis: [...usedApiSet],
  };
}

export function checkSourcePreFlight(source: string, config: RobotConfig): PreFlightResult {
  try {
    return checkPreFlight(parse(source), config);
  } catch (err) {
    if (err instanceof EngineError) {
      return {
        ok: false,
        errors: [
          {
            key: err.key,
            line: err.line,
            column: err.column,
            params: err.params,
          },
        ],
        usedApis: [],
      };
    }
    throw err;
  }
}
