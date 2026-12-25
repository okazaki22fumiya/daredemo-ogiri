// node_modules/zod/v4/core/core.js
var _a;
function $constructor(name, initializer, params) {
  function init(inst, def) {
    if (!inst._zod) {
      Object.defineProperty(inst, "_zod", {
        value: {
          def,
          constr: _,
          traits: new Set
        },
        enumerable: false
      });
    }
    if (inst._zod.traits.has(name)) {
      return;
    }
    inst._zod.traits.add(name);
    initializer(inst, def);
    const proto = _.prototype;
    const keys = Object.keys(proto);
    for (let i = 0;i < keys.length; i++) {
      const k = keys[i];
      if (!(k in inst)) {
        inst[k] = proto[k].bind(inst);
      }
    }
  }
  const Parent = params?.Parent ?? Object;

  class Definition extends Parent {
  }
  Object.defineProperty(Definition, "name", { value: name });
  function _(def) {
    var _a;
    const inst = params?.Parent ? new Definition : this;
    init(inst, def);
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    for (const fn of inst._zod.deferred) {
      fn();
    }
    return inst;
  }
  Object.defineProperty(_, "init", { value: init });
  Object.defineProperty(_, Symbol.hasInstance, {
    value: (inst) => {
      if (params?.Parent && inst instanceof params.Parent)
        return true;
      return inst?._zod?.traits?.has(name);
    }
  });
  Object.defineProperty(_, "name", { value: name });
  return _;
}
var $brand = Symbol("zod_brand");

class $ZodAsyncError extends Error {
  constructor() {
    super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
  }
}

class $ZodEncodeError extends Error {
  constructor(name) {
    super(`Encountered unidirectional transform during encode: ${name}`);
    this.name = "ZodEncodeError";
  }
}
(_a = globalThis).__zod_globalConfig ?? (_a.__zod_globalConfig = {});
var globalConfig = globalThis.__zod_globalConfig;
function config(newConfig) {
  if (newConfig)
    Object.assign(globalConfig, newConfig);
  return globalConfig;
}
// node_modules/zod/v4/core/util.js
function getEnumValues(entries) {
  const numericValues = Object.values(entries).filter((v) => typeof v === "number");
  const values = Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
  return values;
}
function jsonStringifyReplacer(_, value) {
  if (typeof value === "bigint")
    return value.toString();
  return value;
}
function cached(getter) {
  const set = false;
  return {
    get value() {
      if (!set) {
        const value = getter();
        Object.defineProperty(this, "value", { value });
        return value;
      }
      throw new Error("cached value already set");
    }
  };
}
function nullish(input) {
  return input === null || input === undefined;
}
function cleanRegex(source) {
  const start = source.startsWith("^") ? 1 : 0;
  const end = source.endsWith("$") ? source.length - 1 : source.length;
  return source.slice(start, end);
}
function floatSafeRemainder(val, step) {
  const ratio = val / step;
  const roundedRatio = Math.round(ratio);
  const tolerance = Number.EPSILON * Math.max(Math.abs(ratio), 1);
  if (Math.abs(ratio - roundedRatio) < tolerance)
    return 0;
  return ratio - roundedRatio;
}
var EVALUATING = /* @__PURE__ */ Symbol("evaluating");
function defineLazy(object, key, getter) {
  let value = undefined;
  Object.defineProperty(object, key, {
    get() {
      if (value === EVALUATING) {
        return;
      }
      if (value === undefined) {
        value = EVALUATING;
        value = getter();
      }
      return value;
    },
    set(v) {
      Object.defineProperty(object, key, {
        value: v
      });
    },
    configurable: true
  });
}
function assignProp(target, prop, value) {
  Object.defineProperty(target, prop, {
    value,
    writable: true,
    enumerable: true,
    configurable: true
  });
}
function mergeDefs(...defs) {
  const mergedDescriptors = {};
  for (const def of defs) {
    const descriptors = Object.getOwnPropertyDescriptors(def);
    Object.assign(mergedDescriptors, descriptors);
  }
  return Object.defineProperties({}, mergedDescriptors);
}
function esc(str) {
  return JSON.stringify(str);
}
function slugify(input) {
  return input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
var captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {};
function isObject(data) {
  return typeof data === "object" && data !== null && !Array.isArray(data);
}
var allowsEval = /* @__PURE__ */ cached(() => {
  if (globalConfig.jitless) {
    return false;
  }
  if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) {
    return false;
  }
  try {
    const F = Function;
    new F("");
    return true;
  } catch (_) {
    return false;
  }
});
function isPlainObject(o) {
  if (isObject(o) === false)
    return false;
  const ctor = o.constructor;
  if (ctor === undefined)
    return true;
  if (typeof ctor !== "function")
    return true;
  const prot = ctor.prototype;
  if (isObject(prot) === false)
    return false;
  if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) {
    return false;
  }
  return true;
}
function shallowClone(o) {
  if (isPlainObject(o))
    return { ...o };
  if (Array.isArray(o))
    return [...o];
  if (o instanceof Map)
    return new Map(o);
  if (o instanceof Set)
    return new Set(o);
  return o;
}
var propertyKeyTypes = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function clone(inst, def, params) {
  const cl = new inst._zod.constr(def ?? inst._zod.def);
  if (!def || params?.parent)
    cl._zod.parent = inst;
  return cl;
}
function normalizeParams(_params) {
  const params = _params;
  if (!params)
    return {};
  if (typeof params === "string")
    return { error: () => params };
  if (params?.message !== undefined) {
    if (params?.error !== undefined)
      throw new Error("Cannot specify both `message` and `error` params");
    params.error = params.message;
  }
  delete params.message;
  if (typeof params.error === "string")
    return { ...params, error: () => params.error };
  return params;
}
function optionalKeys(shape) {
  return Object.keys(shape).filter((k) => {
    return shape[k]._zod.optin === "optional" && shape[k]._zod.optout === "optional";
  });
}
var NUMBER_FORMAT_RANGES = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-340282346638528860000000000000000000000, 340282346638528860000000000000000000000],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
};
function pick(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const newShape = {};
      for (const key in mask) {
        if (!(key in currDef.shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        newShape[key] = currDef.shape[key];
      }
      assignProp(this, "shape", newShape);
      return newShape;
    },
    checks: []
  });
  return clone(schema, def);
}
function omit(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const newShape = { ...schema._zod.def.shape };
      for (const key in mask) {
        if (!(key in currDef.shape)) {
          throw new Error(`Unrecognized key: "${key}"`);
        }
        if (!mask[key])
          continue;
        delete newShape[key];
      }
      assignProp(this, "shape", newShape);
      return newShape;
    },
    checks: []
  });
  return clone(schema, def);
}
function extend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to extend: expected a plain object");
  }
  const checks = schema._zod.def.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    const existingShape = schema._zod.def.shape;
    for (const key in shape) {
      if (Object.getOwnPropertyDescriptor(existingShape, key) !== undefined) {
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
      }
    }
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    }
  });
  return clone(schema, def);
}
function safeExtend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to safeExtend: expected a plain object");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const _shape = { ...schema._zod.def.shape, ...shape };
      assignProp(this, "shape", _shape);
      return _shape;
    }
  });
  return clone(schema, def);
}
function merge(a, b) {
  if (a._zod.def.checks?.length) {
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  }
  const def = mergeDefs(a._zod.def, {
    get shape() {
      const _shape = { ...a._zod.def.shape, ...b._zod.def.shape };
      assignProp(this, "shape", _shape);
      return _shape;
    },
    get catchall() {
      return b._zod.def.catchall;
    },
    checks: b._zod.def.checks ?? []
  });
  return clone(a, def);
}
function partial(Class, schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".partial() cannot be used on object schemas containing refinements");
  }
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const oldShape = schema._zod.def.shape;
      const shape = { ...oldShape };
      if (mask) {
        for (const key in mask) {
          if (!(key in oldShape)) {
            throw new Error(`Unrecognized key: "${key}"`);
          }
          if (!mask[key])
            continue;
          shape[key] = Class ? new Class({
            type: "optional",
            innerType: oldShape[key]
          }) : oldShape[key];
        }
      } else {
        for (const key in oldShape) {
          shape[key] = Class ? new Class({
            type: "optional",
            innerType: oldShape[key]
          }) : oldShape[key];
        }
      }
      assignProp(this, "shape", shape);
      return shape;
    },
    checks: []
  });
  return clone(schema, def);
}
function required(Class, schema, mask) {
  const def = mergeDefs(schema._zod.def, {
    get shape() {
      const oldShape = schema._zod.def.shape;
      const shape = { ...oldShape };
      if (mask) {
        for (const key in mask) {
          if (!(key in shape)) {
            throw new Error(`Unrecognized key: "${key}"`);
          }
          if (!mask[key])
            continue;
          shape[key] = new Class({
            type: "nonoptional",
            innerType: oldShape[key]
          });
        }
      } else {
        for (const key in oldShape) {
          shape[key] = new Class({
            type: "nonoptional",
            innerType: oldShape[key]
          });
        }
      }
      assignProp(this, "shape", shape);
      return shape;
    }
  });
  return clone(schema, def);
}
function aborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue !== true) {
      return true;
    }
  }
  return false;
}
function explicitlyAborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue === false) {
      return true;
    }
  }
  return false;
}
function prefixIssues(path, issues) {
  return issues.map((iss) => {
    var _a;
    (_a = iss).path ?? (_a.path = []);
    iss.path.unshift(path);
    return iss;
  });
}
function unwrapMessage(message) {
  return typeof message === "string" ? message : message?.message;
}
function finalizeIssue(iss, ctx, config) {
  const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config.customError?.(iss)) ?? unwrapMessage(config.localeError?.(iss)) ?? "Invalid input";
  const { inst: _inst, continue: _continue, input: _input, ...rest } = iss;
  rest.path ?? (rest.path = []);
  rest.message = message;
  if (ctx?.reportInput) {
    rest.input = _input;
  }
  return rest;
}
function getLengthableOrigin(input) {
  if (Array.isArray(input))
    return "array";
  if (typeof input === "string")
    return "string";
  return "unknown";
}
function issue(...args) {
  const [iss, input, inst] = args;
  if (typeof iss === "string") {
    return {
      message: iss,
      code: "custom",
      input,
      inst
    };
  }
  return { ...iss };
}

// node_modules/zod/v4/core/errors.js
var initializer = (inst, def) => {
  inst.name = "$ZodError";
  Object.defineProperty(inst, "_zod", {
    value: inst._zod,
    enumerable: false
  });
  Object.defineProperty(inst, "issues", {
    value: def,
    enumerable: false
  });
  inst.message = JSON.stringify(def, jsonStringifyReplacer, 2);
  Object.defineProperty(inst, "toString", {
    value: () => inst.message,
    enumerable: false
  });
};
var $ZodError = $constructor("$ZodError", initializer);
var $ZodRealError = $constructor("$ZodError", initializer, { Parent: Error });
function flattenError(error, mapper = (issue) => issue.message) {
  const fieldErrors = {};
  const formErrors = [];
  for (const sub of error.issues) {
    if (sub.path.length > 0) {
      fieldErrors[sub.path[0]] = fieldErrors[sub.path[0]] || [];
      fieldErrors[sub.path[0]].push(mapper(sub));
    } else {
      formErrors.push(mapper(sub));
    }
  }
  return { formErrors, fieldErrors };
}
function formatError(error, mapper = (issue) => issue.message) {
  const fieldErrors = { _errors: [] };
  const processError = (error, path = []) => {
    for (const issue of error.issues) {
      if (issue.code === "invalid_union" && issue.errors.length) {
        issue.errors.map((issues) => processError({ issues }, [...path, ...issue.path]));
      } else if (issue.code === "invalid_key") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else if (issue.code === "invalid_element") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else {
        const fullpath = [...path, ...issue.path];
        if (fullpath.length === 0) {
          fieldErrors._errors.push(mapper(issue));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < fullpath.length) {
            const el = fullpath[i];
            const terminal = i === fullpath.length - 1;
            if (!terminal) {
              curr[el] = curr[el] || { _errors: [] };
            } else {
              curr[el] = curr[el] || { _errors: [] };
              curr[el]._errors.push(mapper(issue));
            }
            curr = curr[el];
            i++;
          }
        }
      }
    }
  };
  processError(error);
  return fieldErrors;
}

// node_modules/zod/v4/core/parse.js
var _parse = (_Err) => (schema, value, _ctx, _params) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  if (result.issues.length) {
    const e = new (_params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, _params?.callee);
    throw e;
  }
  return result.value;
};
var _parseAsync = (_Err) => async (schema, value, _ctx, params) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  if (result.issues.length) {
    const e = new (params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
    captureStackTrace(e, params?.callee);
    throw e;
  }
  return result.value;
};
var _safeParse = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  return result.issues.length ? {
    success: false,
    error: new (_Err ?? $ZodError)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParse = /* @__PURE__ */ _safeParse($ZodRealError);
var _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  return result.issues.length ? {
    success: false,
    error: new _Err(result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  } : { success: true, data: result.value };
};
var safeParseAsync = /* @__PURE__ */ _safeParseAsync($ZodRealError);
var _encode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _parse(_Err)(schema, value, ctx);
};
var _decode = (_Err) => (schema, value, _ctx) => {
  return _parse(_Err)(schema, value, _ctx);
};
var _encodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _parseAsync(_Err)(schema, value, ctx);
};
var _decodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _parseAsync(_Err)(schema, value, _ctx);
};
var _safeEncode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParse(_Err)(schema, value, ctx);
};
var _safeDecode = (_Err) => (schema, value, _ctx) => {
  return _safeParse(_Err)(schema, value, _ctx);
};
var _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParseAsync(_Err)(schema, value, ctx);
};
var _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _safeParseAsync(_Err)(schema, value, _ctx);
};
// node_modules/zod/v4/core/regexes.js
var cuid = /^[cC][0-9a-z]{6,}$/;
var cuid2 = /^[0-9a-z]+$/;
var ulid = /^[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$/;
var xid = /^[0-9a-vA-V]{20}$/;
var ksuid = /^[A-Za-z0-9]{27}$/;
var nanoid = /^[a-zA-Z0-9_-]{21}$/;
var duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
var guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
var uuid = (version) => {
  if (!version)
    return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
  return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
};
var email = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
var _emoji = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
function emoji() {
  return new RegExp(_emoji, "u");
}
var ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
var cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
var cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|::|([0-9a-fA-F]{1,4})?::([0-9a-fA-F]{1,4}:?){0,6})\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
var base64url = /^[A-Za-z0-9_-]*$/;
var httpProtocol = /^https?$/;
var e164 = /^\+[1-9]\d{6,14}$/;
var dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
var date = /* @__PURE__ */ new RegExp(`^${dateSource}$`);
function timeSource(args) {
  const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
  const regex = typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
  return regex;
}
function time(args) {
  return new RegExp(`^${timeSource(args)}$`);
}
function datetime(args) {
  const time = timeSource({ precision: args.precision });
  const opts = ["Z"];
  if (args.local)
    opts.push("");
  if (args.offset)
    opts.push(`([+-](?:[01]\\d|2[0-3]):[0-5]\\d)`);
  const timeRegex = `${time}(?:${opts.join("|")})`;
  return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
}
var string = (params) => {
  const regex = params ? `[\\s\\S]{${params?.minimum ?? 0},${params?.maximum ?? ""}}` : `[\\s\\S]*`;
  return new RegExp(`^${regex}$`);
};
var integer = /^-?\d+$/;
var number = /^-?\d+(?:\.\d+)?$/;
var boolean = /^(?:true|false)$/i;
var lowercase = /^[^A-Z]*$/;
var uppercase = /^[^a-z]*$/;

// node_modules/zod/v4/core/checks.js
var $ZodCheck = /* @__PURE__ */ $constructor("$ZodCheck", (inst, def) => {
  var _a;
  inst._zod ?? (inst._zod = {});
  inst._zod.def = def;
  (_a = inst._zod).onattach ?? (_a.onattach = []);
});
var numericOriginMap = {
  number: "number",
  bigint: "bigint",
  object: "date"
};
var $ZodCheckLessThan = /* @__PURE__ */ $constructor("$ZodCheckLessThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    const curr = (def.inclusive ? bag.maximum : bag.exclusiveMaximum) ?? Number.POSITIVE_INFINITY;
    if (def.value < curr) {
      if (def.inclusive)
        bag.maximum = def.value;
      else
        bag.exclusiveMaximum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value <= def.value : payload.value < def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckGreaterThan = /* @__PURE__ */ $constructor("$ZodCheckGreaterThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    const curr = (def.inclusive ? bag.minimum : bag.exclusiveMinimum) ?? Number.NEGATIVE_INFINITY;
    if (def.value > curr) {
      if (def.inclusive)
        bag.minimum = def.value;
      else
        bag.exclusiveMinimum = def.value;
    }
  });
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value >= def.value : payload.value > def.value) {
      return;
    }
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMultipleOf = /* @__PURE__ */ $constructor("$ZodCheckMultipleOf", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst) => {
    var _a;
    (_a = inst._zod.bag).multipleOf ?? (_a.multipleOf = def.value);
  });
  inst._zod.check = (payload) => {
    if (typeof payload.value !== typeof def.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    const isMultiple = typeof payload.value === "bigint" ? payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0;
    if (isMultiple)
      return;
    payload.issues.push({
      origin: typeof payload.value,
      code: "not_multiple_of",
      divisor: def.value,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckNumberFormat = /* @__PURE__ */ $constructor("$ZodCheckNumberFormat", (inst, def) => {
  $ZodCheck.init(inst, def);
  def.format = def.format || "float64";
  const isInt = def.format?.includes("int");
  const origin = isInt ? "int" : "number";
  const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.format = def.format;
    bag.minimum = minimum;
    bag.maximum = maximum;
    if (isInt)
      bag.pattern = integer;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    if (isInt) {
      if (!Number.isInteger(input)) {
        payload.issues.push({
          expected: origin,
          format: def.format,
          code: "invalid_type",
          continue: false,
          input,
          inst
        });
        return;
      }
      if (!Number.isSafeInteger(input)) {
        if (input > 0) {
          payload.issues.push({
            input,
            code: "too_big",
            maximum: Number.MAX_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        } else {
          payload.issues.push({
            input,
            code: "too_small",
            minimum: Number.MIN_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        }
        return;
      }
    }
    if (input < minimum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_small",
        minimum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
    if (input > maximum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_big",
        maximum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCheckMaxLength = /* @__PURE__ */ $constructor("$ZodCheckMaxLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const curr = inst._zod.bag.maximum ?? Number.POSITIVE_INFINITY;
    if (def.maximum < curr)
      inst._zod.bag.maximum = def.maximum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length <= def.maximum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: def.maximum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMinLength = /* @__PURE__ */ $constructor("$ZodCheckMinLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const curr = inst._zod.bag.minimum ?? Number.NEGATIVE_INFINITY;
    if (def.minimum > curr)
      inst._zod.bag.minimum = def.minimum;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length >= def.minimum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: def.minimum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLengthEquals = /* @__PURE__ */ $constructor("$ZodCheckLengthEquals", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== undefined;
  });
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.minimum = def.length;
    bag.maximum = def.length;
    bag.length = def.length;
  });
  inst._zod.check = (payload) => {
    const input = payload.value;
    const length = input.length;
    if (length === def.length)
      return;
    const origin = getLengthableOrigin(input);
    const tooBig = length > def.length;
    payload.issues.push({
      origin,
      ...tooBig ? { code: "too_big", maximum: def.length } : { code: "too_small", minimum: def.length },
      inclusive: true,
      exact: true,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStringFormat = /* @__PURE__ */ $constructor("$ZodCheckStringFormat", (inst, def) => {
  var _a, _b;
  $ZodCheck.init(inst, def);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.format = def.format;
    if (def.pattern) {
      bag.patterns ?? (bag.patterns = new Set);
      bag.patterns.add(def.pattern);
    }
  });
  if (def.pattern)
    (_a = inst._zod).check ?? (_a.check = (payload) => {
      def.pattern.lastIndex = 0;
      if (def.pattern.test(payload.value))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: def.format,
        input: payload.value,
        ...def.pattern ? { pattern: def.pattern.toString() } : {},
        inst,
        continue: !def.abort
      });
    });
  else
    (_b = inst._zod).check ?? (_b.check = () => {});
});
var $ZodCheckRegex = /* @__PURE__ */ $constructor("$ZodCheckRegex", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    def.pattern.lastIndex = 0;
    if (def.pattern.test(payload.value))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: payload.value,
      pattern: def.pattern.toString(),
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLowerCase = /* @__PURE__ */ $constructor("$ZodCheckLowerCase", (inst, def) => {
  def.pattern ?? (def.pattern = lowercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckUpperCase = /* @__PURE__ */ $constructor("$ZodCheckUpperCase", (inst, def) => {
  def.pattern ?? (def.pattern = uppercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckIncludes = /* @__PURE__ */ $constructor("$ZodCheckIncludes", (inst, def) => {
  $ZodCheck.init(inst, def);
  const escapedRegex = escapeRegex(def.includes);
  const pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position}}${escapedRegex}` : escapedRegex);
  def.pattern = pattern;
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.includes(def.includes, def.position))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: def.includes,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStartsWith = /* @__PURE__ */ $constructor("$ZodCheckStartsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.startsWith(def.prefix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: def.prefix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckEndsWith = /* @__PURE__ */ $constructor("$ZodCheckEndsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.onattach.push((inst) => {
    const bag = inst._zod.bag;
    bag.patterns ?? (bag.patterns = new Set);
    bag.patterns.add(pattern);
  });
  inst._zod.check = (payload) => {
    if (payload.value.endsWith(def.suffix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: def.suffix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckOverwrite = /* @__PURE__ */ $constructor("$ZodCheckOverwrite", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.check = (payload) => {
    payload.value = def.tx(payload.value);
  };
});

// node_modules/zod/v4/core/doc.js
class Doc {
  constructor(args = []) {
    this.content = [];
    this.indent = 0;
    if (this)
      this.args = args;
  }
  indented(fn) {
    this.indent += 1;
    fn(this);
    this.indent -= 1;
  }
  write(arg) {
    if (typeof arg === "function") {
      arg(this, { execution: "sync" });
      arg(this, { execution: "async" });
      return;
    }
    const content = arg;
    const lines = content.split(`
`).filter((x) => x);
    const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
    const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
    for (const line of dedented) {
      this.content.push(line);
    }
  }
  compile() {
    const F = Function;
    const args = this?.args;
    const content = this?.content ?? [``];
    const lines = [...content.map((x) => `  ${x}`)];
    return new F(...args, lines.join(`
`));
  }
}

// node_modules/zod/v4/core/versions.js
var version = {
  major: 4,
  minor: 4,
  patch: 3
};

// node_modules/zod/v4/core/schemas.js
var $ZodType = /* @__PURE__ */ $constructor("$ZodType", (inst, def) => {
  var _a;
  inst ?? (inst = {});
  inst._zod.def = def;
  inst._zod.bag = inst._zod.bag || {};
  inst._zod.version = version;
  const checks = [...inst._zod.def.checks ?? []];
  if (inst._zod.traits.has("$ZodCheck")) {
    checks.unshift(inst);
  }
  for (const ch of checks) {
    for (const fn of ch._zod.onattach) {
      fn(inst);
    }
  }
  if (checks.length === 0) {
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    inst._zod.deferred?.push(() => {
      inst._zod.run = inst._zod.parse;
    });
  } else {
    const runChecks = (payload, checks, ctx) => {
      let isAborted = aborted(payload);
      let asyncResult;
      for (const ch of checks) {
        if (ch._zod.def.when) {
          if (explicitlyAborted(payload))
            continue;
          const shouldRun = ch._zod.def.when(payload);
          if (!shouldRun)
            continue;
        } else if (isAborted) {
          continue;
        }
        const currLen = payload.issues.length;
        const _ = ch._zod.check(payload);
        if (_ instanceof Promise && ctx?.async === false) {
          throw new $ZodAsyncError;
        }
        if (asyncResult || _ instanceof Promise) {
          asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
            await _;
            const nextLen = payload.issues.length;
            if (nextLen === currLen)
              return;
            if (!isAborted)
              isAborted = aborted(payload, currLen);
          });
        } else {
          const nextLen = payload.issues.length;
          if (nextLen === currLen)
            continue;
          if (!isAborted)
            isAborted = aborted(payload, currLen);
        }
      }
      if (asyncResult) {
        return asyncResult.then(() => {
          return payload;
        });
      }
      return payload;
    };
    const handleCanaryResult = (canary, payload, ctx) => {
      if (aborted(canary)) {
        canary.aborted = true;
        return canary;
      }
      const checkResult = runChecks(payload, checks, ctx);
      if (checkResult instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return checkResult.then((checkResult) => inst._zod.parse(checkResult, ctx));
      }
      return inst._zod.parse(checkResult, ctx);
    };
    inst._zod.run = (payload, ctx) => {
      if (ctx.skipChecks) {
        return inst._zod.parse(payload, ctx);
      }
      if (ctx.direction === "backward") {
        const canary = inst._zod.parse({ value: payload.value, issues: [] }, { ...ctx, skipChecks: true });
        if (canary instanceof Promise) {
          return canary.then((canary) => {
            return handleCanaryResult(canary, payload, ctx);
          });
        }
        return handleCanaryResult(canary, payload, ctx);
      }
      const result = inst._zod.parse(payload, ctx);
      if (result instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return result.then((result) => runChecks(result, checks, ctx));
      }
      return runChecks(result, checks, ctx);
    };
  }
  defineLazy(inst, "~standard", () => ({
    validate: (value) => {
      try {
        const r = safeParse(inst, value);
        return r.success ? { value: r.data } : { issues: r.error?.issues };
      } catch (_) {
        return safeParseAsync(inst, value).then((r) => r.success ? { value: r.data } : { issues: r.error?.issues });
      }
    },
    vendor: "zod",
    version: 1
  }));
});
var $ZodString = /* @__PURE__ */ $constructor("$ZodString", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = [...inst?._zod.bag?.patterns ?? []].pop() ?? string(inst._zod.bag);
  inst._zod.parse = (payload, _) => {
    if (def.coerce)
      try {
        payload.value = String(payload.value);
      } catch (_) {}
    if (typeof payload.value === "string")
      return payload;
    payload.issues.push({
      expected: "string",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
var $ZodStringFormat = /* @__PURE__ */ $constructor("$ZodStringFormat", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  $ZodString.init(inst, def);
});
var $ZodGUID = /* @__PURE__ */ $constructor("$ZodGUID", (inst, def) => {
  def.pattern ?? (def.pattern = guid);
  $ZodStringFormat.init(inst, def);
});
var $ZodUUID = /* @__PURE__ */ $constructor("$ZodUUID", (inst, def) => {
  if (def.version) {
    const versionMap = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    };
    const v = versionMap[def.version];
    if (v === undefined)
      throw new Error(`Invalid UUID version: "${def.version}"`);
    def.pattern ?? (def.pattern = uuid(v));
  } else
    def.pattern ?? (def.pattern = uuid());
  $ZodStringFormat.init(inst, def);
});
var $ZodEmail = /* @__PURE__ */ $constructor("$ZodEmail", (inst, def) => {
  def.pattern ?? (def.pattern = email);
  $ZodStringFormat.init(inst, def);
});
var $ZodURL = /* @__PURE__ */ $constructor("$ZodURL", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    try {
      const trimmed = payload.value.trim();
      if (!def.normalize && def.protocol?.source === httpProtocol.source) {
        if (!/^https?:\/\//i.test(trimmed)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid URL format",
            input: payload.value,
            inst,
            continue: !def.abort
          });
          return;
        }
      }
      const url = new URL(trimmed);
      if (def.hostname) {
        def.hostname.lastIndex = 0;
        if (!def.hostname.test(url.hostname)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid hostname",
            pattern: def.hostname.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.protocol) {
        def.protocol.lastIndex = 0;
        if (!def.protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid protocol",
            pattern: def.protocol.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
      }
      if (def.normalize) {
        payload.value = url.href;
      } else {
        payload.value = trimmed;
      }
      return;
    } catch (_) {
      payload.issues.push({
        code: "invalid_format",
        format: "url",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodEmoji = /* @__PURE__ */ $constructor("$ZodEmoji", (inst, def) => {
  def.pattern ?? (def.pattern = emoji());
  $ZodStringFormat.init(inst, def);
});
var $ZodNanoID = /* @__PURE__ */ $constructor("$ZodNanoID", (inst, def) => {
  def.pattern ?? (def.pattern = nanoid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID = /* @__PURE__ */ $constructor("$ZodCUID", (inst, def) => {
  def.pattern ?? (def.pattern = cuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID2 = /* @__PURE__ */ $constructor("$ZodCUID2", (inst, def) => {
  def.pattern ?? (def.pattern = cuid2);
  $ZodStringFormat.init(inst, def);
});
var $ZodULID = /* @__PURE__ */ $constructor("$ZodULID", (inst, def) => {
  def.pattern ?? (def.pattern = ulid);
  $ZodStringFormat.init(inst, def);
});
var $ZodXID = /* @__PURE__ */ $constructor("$ZodXID", (inst, def) => {
  def.pattern ?? (def.pattern = xid);
  $ZodStringFormat.init(inst, def);
});
var $ZodKSUID = /* @__PURE__ */ $constructor("$ZodKSUID", (inst, def) => {
  def.pattern ?? (def.pattern = ksuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodISODateTime = /* @__PURE__ */ $constructor("$ZodISODateTime", (inst, def) => {
  def.pattern ?? (def.pattern = datetime(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODate = /* @__PURE__ */ $constructor("$ZodISODate", (inst, def) => {
  def.pattern ?? (def.pattern = date);
  $ZodStringFormat.init(inst, def);
});
var $ZodISOTime = /* @__PURE__ */ $constructor("$ZodISOTime", (inst, def) => {
  def.pattern ?? (def.pattern = time(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODuration = /* @__PURE__ */ $constructor("$ZodISODuration", (inst, def) => {
  def.pattern ?? (def.pattern = duration);
  $ZodStringFormat.init(inst, def);
});
var $ZodIPv4 = /* @__PURE__ */ $constructor("$ZodIPv4", (inst, def) => {
  def.pattern ?? (def.pattern = ipv4);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `ipv4`;
});
var $ZodIPv6 = /* @__PURE__ */ $constructor("$ZodIPv6", (inst, def) => {
  def.pattern ?? (def.pattern = ipv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.format = `ipv6`;
  inst._zod.check = (payload) => {
    try {
      new URL(`http://[${payload.value}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "ipv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCIDRv4 = /* @__PURE__ */ $constructor("$ZodCIDRv4", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv4);
  $ZodStringFormat.init(inst, def);
});
var $ZodCIDRv6 = /* @__PURE__ */ $constructor("$ZodCIDRv6", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    const parts = payload.value.split("/");
    try {
      if (parts.length !== 2)
        throw new Error;
      const [address, prefix] = parts;
      if (!prefix)
        throw new Error;
      const prefixNum = Number(prefix);
      if (`${prefixNum}` !== prefix)
        throw new Error;
      if (prefixNum < 0 || prefixNum > 128)
        throw new Error;
      new URL(`http://[${address}]`);
    } catch {
      payload.issues.push({
        code: "invalid_format",
        format: "cidrv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
function isValidBase64(data) {
  if (data === "")
    return true;
  if (/\s/.test(data))
    return false;
  if (data.length % 4 !== 0)
    return false;
  try {
    atob(data);
    return true;
  } catch {
    return false;
  }
}
var $ZodBase64 = /* @__PURE__ */ $constructor("$ZodBase64", (inst, def) => {
  def.pattern ?? (def.pattern = base64);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.contentEncoding = "base64";
  inst._zod.check = (payload) => {
    if (isValidBase64(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
function isValidBase64URL(data) {
  if (!base64url.test(data))
    return false;
  const base64 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  return isValidBase64(padded);
}
var $ZodBase64URL = /* @__PURE__ */ $constructor("$ZodBase64URL", (inst, def) => {
  def.pattern ?? (def.pattern = base64url);
  $ZodStringFormat.init(inst, def);
  inst._zod.bag.contentEncoding = "base64url";
  inst._zod.check = (payload) => {
    if (isValidBase64URL(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodE164 = /* @__PURE__ */ $constructor("$ZodE164", (inst, def) => {
  def.pattern ?? (def.pattern = e164);
  $ZodStringFormat.init(inst, def);
});
function isValidJWT(token, algorithm = null) {
  try {
    const tokensParts = token.split(".");
    if (tokensParts.length !== 3)
      return false;
    const [header] = tokensParts;
    if (!header)
      return false;
    const parsedHeader = JSON.parse(atob(header));
    if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT")
      return false;
    if (!parsedHeader.alg)
      return false;
    if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm))
      return false;
    return true;
  } catch {
    return false;
  }
}
var $ZodJWT = /* @__PURE__ */ $constructor("$ZodJWT", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (isValidJWT(payload.value, def.alg))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodNumber = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = inst._zod.bag.pattern ?? number;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Number(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) {
      return payload;
    }
    const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? "Infinity" : undefined : undefined;
    payload.issues.push({
      expected: "number",
      code: "invalid_type",
      input,
      inst,
      ...received ? { received } : {}
    });
    return payload;
  };
});
var $ZodNumberFormat = /* @__PURE__ */ $constructor("$ZodNumberFormat", (inst, def) => {
  $ZodCheckNumberFormat.init(inst, def);
  $ZodNumber.init(inst, def);
});
var $ZodBoolean = /* @__PURE__ */ $constructor("$ZodBoolean", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = boolean;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Boolean(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "boolean")
      return payload;
    payload.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodUnknown = /* @__PURE__ */ $constructor("$ZodUnknown", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload) => payload;
});
var $ZodNever = /* @__PURE__ */ $constructor("$ZodNever", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    payload.issues.push({
      expected: "never",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
function handleArrayResult(result, final, index) {
  if (result.issues.length) {
    final.issues.push(...prefixIssues(index, result.issues));
  }
  final.value[index] = result.value;
}
var $ZodArray = /* @__PURE__ */ $constructor("$ZodArray", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!Array.isArray(input)) {
      payload.issues.push({
        expected: "array",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = Array(input.length);
    const proms = [];
    for (let i = 0;i < input.length; i++) {
      const item = input[i];
      const result = def.element._zod.run({
        value: item,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        proms.push(result.then((result) => handleArrayResult(result, payload, i)));
      } else {
        handleArrayResult(result, payload, i);
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
function handlePropertyResult(result, final, key, input, isOptionalIn, isOptionalOut) {
  const isPresent = key in input;
  if (result.issues.length) {
    if (isOptionalIn && isOptionalOut && !isPresent) {
      return;
    }
    final.issues.push(...prefixIssues(key, result.issues));
  }
  if (!isPresent && !isOptionalIn) {
    if (!result.issues.length) {
      final.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: undefined,
        path: [key]
      });
    }
    return;
  }
  if (result.value === undefined) {
    if (isPresent) {
      final.value[key] = undefined;
    }
  } else {
    final.value[key] = result.value;
  }
}
function normalizeDef(def) {
  const keys = Object.keys(def.shape);
  for (const k of keys) {
    if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) {
      throw new Error(`Invalid element at key "${k}": expected a Zod schema`);
    }
  }
  const okeys = optionalKeys(def.shape);
  return {
    ...def,
    keys,
    keySet: new Set(keys),
    numKeys: keys.length,
    optionalKeys: new Set(okeys)
  };
}
function handleCatchall(proms, input, payload, ctx, def, inst) {
  const unrecognized = [];
  const keySet = def.keySet;
  const _catchall = def.catchall._zod;
  const t = _catchall.def.type;
  const isOptionalIn = _catchall.optin === "optional";
  const isOptionalOut = _catchall.optout === "optional";
  for (const key in input) {
    if (key === "__proto__")
      continue;
    if (keySet.has(key))
      continue;
    if (t === "never") {
      unrecognized.push(key);
      continue;
    }
    const r = _catchall.run({ value: input[key], issues: [] }, ctx);
    if (r instanceof Promise) {
      proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut)));
    } else {
      handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
    }
  }
  if (unrecognized.length) {
    payload.issues.push({
      code: "unrecognized_keys",
      keys: unrecognized,
      input,
      inst
    });
  }
  if (!proms.length)
    return payload;
  return Promise.all(proms).then(() => {
    return payload;
  });
}
var $ZodObject = /* @__PURE__ */ $constructor("$ZodObject", (inst, def) => {
  $ZodType.init(inst, def);
  const desc = Object.getOwnPropertyDescriptor(def, "shape");
  if (!desc?.get) {
    const sh = def.shape;
    Object.defineProperty(def, "shape", {
      get: () => {
        const newSh = { ...sh };
        Object.defineProperty(def, "shape", {
          value: newSh
        });
        return newSh;
      }
    });
  }
  const _normalized = cached(() => normalizeDef(def));
  defineLazy(inst._zod, "propValues", () => {
    const shape = def.shape;
    const propValues = {};
    for (const key in shape) {
      const field = shape[key]._zod;
      if (field.values) {
        propValues[key] ?? (propValues[key] = new Set);
        for (const v of field.values)
          propValues[key].add(v);
      }
    }
    return propValues;
  });
  const isObject2 = isObject;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = {};
    const proms = [];
    const shape = value.shape;
    for (const key of value.keys) {
      const el = shape[key];
      const isOptionalIn = el._zod.optin === "optional";
      const isOptionalOut = el._zod.optout === "optional";
      const r = el._zod.run({ value: input[key], issues: [] }, ctx);
      if (r instanceof Promise) {
        proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut)));
      } else {
        handlePropertyResult(r, payload, key, input, isOptionalIn, isOptionalOut);
      }
    }
    if (!catchall) {
      return proms.length ? Promise.all(proms).then(() => payload) : payload;
    }
    return handleCatchall(proms, input, payload, ctx, _normalized.value, inst);
  };
});
var $ZodObjectJIT = /* @__PURE__ */ $constructor("$ZodObjectJIT", (inst, def) => {
  $ZodObject.init(inst, def);
  const superParse = inst._zod.parse;
  const _normalized = cached(() => normalizeDef(def));
  const generateFastpass = (shape) => {
    const doc = new Doc(["shape", "payload", "ctx"]);
    const normalized = _normalized.value;
    const parseStr = (key) => {
      const k = esc(key);
      return `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
    };
    doc.write(`const input = payload.value;`);
    const ids = Object.create(null);
    let counter = 0;
    for (const key of normalized.keys) {
      ids[key] = `key_${counter++}`;
    }
    doc.write(`const newResult = {};`);
    for (const key of normalized.keys) {
      const id = ids[key];
      const k = esc(key);
      const schema = shape[key];
      const isOptionalIn = schema?._zod?.optin === "optional";
      const isOptionalOut = schema?._zod?.optout === "optional";
      doc.write(`const ${id} = ${parseStr(key)};`);
      if (isOptionalIn && isOptionalOut) {
        doc.write(`
        if (${id}.issues.length) {
          if (${k} in input) {
            payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
              ...iss,
              path: iss.path ? [${k}, ...iss.path] : [${k}]
            })));
          }
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
      } else if (!isOptionalIn) {
        doc.write(`
        const ${id}_present = ${k} in input;
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
        }

        if (${id}_present) {
          if (${id}.value === undefined) {
            newResult[${k}] = undefined;
          } else {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
      } else {
        doc.write(`
        if (${id}.issues.length) {
          payload.issues = payload.issues.concat(${id}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${k}, ...iss.path] : [${k}]
          })));
        }
        
        if (${id}.value === undefined) {
          if (${k} in input) {
            newResult[${k}] = undefined;
          }
        } else {
          newResult[${k}] = ${id}.value;
        }
        
      `);
      }
    }
    doc.write(`payload.value = newResult;`);
    doc.write(`return payload;`);
    const fn = doc.compile();
    return (payload, ctx) => fn(shape, payload, ctx);
  };
  let fastpass;
  const isObject2 = isObject;
  const jit = !globalConfig.jitless;
  const allowsEval2 = allowsEval;
  const fastEnabled = jit && allowsEval2.value;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
      if (!fastpass)
        fastpass = generateFastpass(def.shape);
      payload = fastpass(payload, ctx);
      if (!catchall)
        return payload;
      return handleCatchall([], input, payload, ctx, value, inst);
    }
    return superParse(payload, ctx);
  };
});
function handleUnionResults(results, final, inst, ctx) {
  for (const result of results) {
    if (result.issues.length === 0) {
      final.value = result.value;
      return final;
    }
  }
  const nonaborted = results.filter((r) => !aborted(r));
  if (nonaborted.length === 1) {
    final.value = nonaborted[0].value;
    return nonaborted[0];
  }
  final.issues.push({
    code: "invalid_union",
    input: final.value,
    inst,
    errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  });
  return final;
}
var $ZodUnion = /* @__PURE__ */ $constructor("$ZodUnion", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.options.some((o) => o._zod.optin === "optional") ? "optional" : undefined);
  defineLazy(inst._zod, "optout", () => def.options.some((o) => o._zod.optout === "optional") ? "optional" : undefined);
  defineLazy(inst._zod, "values", () => {
    if (def.options.every((o) => o._zod.values)) {
      return new Set(def.options.flatMap((option) => Array.from(option._zod.values)));
    }
    return;
  });
  defineLazy(inst._zod, "pattern", () => {
    if (def.options.every((o) => o._zod.pattern)) {
      const patterns = def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
    }
    return;
  });
  const first = def.options.length === 1 ? def.options[0]._zod.run : null;
  inst._zod.parse = (payload, ctx) => {
    if (first) {
      return first(payload, ctx);
    }
    let async = false;
    const results = [];
    for (const option of def.options) {
      const result = option._zod.run({
        value: payload.value,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        results.push(result);
        async = true;
      } else {
        if (result.issues.length === 0)
          return result;
        results.push(result);
      }
    }
    if (!async)
      return handleUnionResults(results, payload, inst, ctx);
    return Promise.all(results).then((results) => {
      return handleUnionResults(results, payload, inst, ctx);
    });
  };
});
var $ZodIntersection = /* @__PURE__ */ $constructor("$ZodIntersection", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    const left = def.left._zod.run({ value: input, issues: [] }, ctx);
    const right = def.right._zod.run({ value: input, issues: [] }, ctx);
    const async = left instanceof Promise || right instanceof Promise;
    if (async) {
      return Promise.all([left, right]).then(([left, right]) => {
        return handleIntersectionResults(payload, left, right);
      });
    }
    return handleIntersectionResults(payload, left, right);
  };
});
function mergeValues(a, b) {
  if (a === b) {
    return { valid: true, data: a };
  }
  if (a instanceof Date && b instanceof Date && +a === +b) {
    return { valid: true, data: a };
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const bKeys = Object.keys(b);
    const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    for (const key of sharedKeys) {
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
        };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return { valid: false, mergeErrorPath: [] };
    }
    const newArray = [];
    for (let index = 0;index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
        };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  }
  return { valid: false, mergeErrorPath: [] };
}
function handleIntersectionResults(result, left, right) {
  const unrecKeys = new Map;
  let unrecIssue;
  for (const iss of left.issues) {
    if (iss.code === "unrecognized_keys") {
      unrecIssue ?? (unrecIssue = iss);
      for (const k of iss.keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k).l = true;
      }
    } else {
      result.issues.push(iss);
    }
  }
  for (const iss of right.issues) {
    if (iss.code === "unrecognized_keys") {
      for (const k of iss.keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k).r = true;
      }
    } else {
      result.issues.push(iss);
    }
  }
  const bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
  if (bothKeys.length && unrecIssue) {
    result.issues.push({ ...unrecIssue, keys: bothKeys });
  }
  if (aborted(result))
    return result;
  const merged = mergeValues(left.value, right.value);
  if (!merged.valid) {
    throw new Error(`Unmergable intersection. Error path: ` + `${JSON.stringify(merged.mergeErrorPath)}`);
  }
  result.value = merged.data;
  return result;
}
var $ZodEnum = /* @__PURE__ */ $constructor("$ZodEnum", (inst, def) => {
  $ZodType.init(inst, def);
  const values = getEnumValues(def.entries);
  const valuesSet = new Set(values);
  inst._zod.values = valuesSet;
  inst._zod.pattern = new RegExp(`^(${values.filter((k) => propertyKeyTypes.has(typeof k)).map((o) => typeof o === "string" ? escapeRegex(o) : o.toString()).join("|")})$`);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (valuesSet.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodTransform = /* @__PURE__ */ $constructor("$ZodTransform", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    const _out = def.transform(payload.value, payload);
    if (ctx.async) {
      const output = _out instanceof Promise ? _out : Promise.resolve(_out);
      return output.then((output) => {
        payload.value = output;
        payload.fallback = true;
        return payload;
      });
    }
    if (_out instanceof Promise) {
      throw new $ZodAsyncError;
    }
    payload.value = _out;
    payload.fallback = true;
    return payload;
  };
});
function handleOptionalResult(result, input) {
  if (input === undefined && (result.issues.length || result.fallback)) {
    return { issues: [], value: undefined };
  }
  return result;
}
var $ZodOptional = /* @__PURE__ */ $constructor("$ZodOptional", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  inst._zod.optout = "optional";
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? new Set([...def.innerType._zod.values, undefined]) : undefined;
  });
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (def.innerType._zod.optin === "optional") {
      const input = payload.value;
      const result = def.innerType._zod.run(payload, ctx);
      if (result instanceof Promise)
        return result.then((r) => handleOptionalResult(r, input));
      return handleOptionalResult(result, input);
    }
    if (payload.value === undefined) {
      return payload;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodExactOptional = /* @__PURE__ */ $constructor("$ZodExactOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "pattern", () => def.innerType._zod.pattern);
  inst._zod.parse = (payload, ctx) => {
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNullable = /* @__PURE__ */ $constructor("$ZodNullable", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "optin", () => def.innerType._zod.optin);
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "pattern", () => {
    const pattern = def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : undefined;
  });
  defineLazy(inst._zod, "values", () => {
    return def.innerType._zod.values ? new Set([...def.innerType._zod.values, null]) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === null)
      return payload;
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodDefault = /* @__PURE__ */ $constructor("$ZodDefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
      return payload;
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleDefaultResult(result, def));
    }
    return handleDefaultResult(result, def);
  };
});
function handleDefaultResult(payload, def) {
  if (payload.value === undefined) {
    payload.value = def.defaultValue;
  }
  return payload;
}
var $ZodPrefault = /* @__PURE__ */ $constructor("$ZodPrefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNonOptional = /* @__PURE__ */ $constructor("$ZodNonOptional", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => {
    const v = def.innerType._zod.values;
    return v ? new Set([...v].filter((x) => x !== undefined)) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleNonOptionalResult(result, inst));
    }
    return handleNonOptionalResult(result, inst);
  };
});
function handleNonOptionalResult(payload, inst) {
  if (!payload.issues.length && payload.value === undefined) {
    payload.issues.push({
      code: "invalid_type",
      expected: "nonoptional",
      input: payload.value,
      inst
    });
  }
  return payload;
}
var $ZodCatch = /* @__PURE__ */ $constructor("$ZodCatch", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  defineLazy(inst._zod, "optout", () => def.innerType._zod.optout);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => {
        payload.value = result.value;
        if (result.issues.length) {
          payload.value = def.catchValue({
            ...payload,
            error: {
              issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
            },
            input: payload.value
          });
          payload.issues = [];
          payload.fallback = true;
        }
        return payload;
      });
    }
    payload.value = result.value;
    if (result.issues.length) {
      payload.value = def.catchValue({
        ...payload,
        error: {
          issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
        },
        input: payload.value
      });
      payload.issues = [];
      payload.fallback = true;
    }
    return payload;
  };
});
var $ZodPipe = /* @__PURE__ */ $constructor("$ZodPipe", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "values", () => def.in._zod.values);
  defineLazy(inst._zod, "optin", () => def.in._zod.optin);
  defineLazy(inst._zod, "optout", () => def.out._zod.optout);
  defineLazy(inst._zod, "propValues", () => def.in._zod.propValues);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      const right = def.out._zod.run(payload, ctx);
      if (right instanceof Promise) {
        return right.then((right) => handlePipeResult(right, def.in, ctx));
      }
      return handlePipeResult(right, def.in, ctx);
    }
    const left = def.in._zod.run(payload, ctx);
    if (left instanceof Promise) {
      return left.then((left) => handlePipeResult(left, def.out, ctx));
    }
    return handlePipeResult(left, def.out, ctx);
  };
});
function handlePipeResult(left, next, ctx) {
  if (left.issues.length) {
    left.aborted = true;
    return left;
  }
  return next._zod.run({ value: left.value, issues: left.issues, fallback: left.fallback }, ctx);
}
var $ZodReadonly = /* @__PURE__ */ $constructor("$ZodReadonly", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "propValues", () => def.innerType._zod.propValues);
  defineLazy(inst._zod, "values", () => def.innerType._zod.values);
  defineLazy(inst._zod, "optin", () => def.innerType?._zod?.optin);
  defineLazy(inst._zod, "optout", () => def.innerType?._zod?.optout);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then(handleReadonlyResult);
    }
    return handleReadonlyResult(result);
  };
});
function handleReadonlyResult(payload) {
  payload.value = Object.freeze(payload.value);
  return payload;
}
var $ZodCustom = /* @__PURE__ */ $constructor("$ZodCustom", (inst, def) => {
  $ZodCheck.init(inst, def);
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _) => {
    return payload;
  };
  inst._zod.check = (payload) => {
    const input = payload.value;
    const r = def.fn(input);
    if (r instanceof Promise) {
      return r.then((r) => handleRefineResult(r, payload, input, inst));
    }
    handleRefineResult(r, payload, input, inst);
    return;
  };
});
function handleRefineResult(result, payload, input, inst) {
  if (!result) {
    const _iss = {
      code: "custom",
      input,
      inst,
      path: [...inst._zod.def.path ?? []],
      continue: !inst._zod.def.abort
    };
    if (inst._zod.def.params)
      _iss.params = inst._zod.def.params;
    payload.issues.push(issue(_iss));
  }
}
// node_modules/zod/v4/core/registries.js
var _a2;
var $output = Symbol("ZodOutput");
var $input = Symbol("ZodInput");

class $ZodRegistry {
  constructor() {
    this._map = new WeakMap;
    this._idmap = new Map;
  }
  add(schema, ..._meta) {
    const meta = _meta[0];
    this._map.set(schema, meta);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.set(meta.id, schema);
    }
    return this;
  }
  clear() {
    this._map = new WeakMap;
    this._idmap = new Map;
    return this;
  }
  remove(schema) {
    const meta = this._map.get(schema);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.delete(meta.id);
    }
    this._map.delete(schema);
    return this;
  }
  get(schema) {
    const p = schema._zod.parent;
    if (p) {
      const pm = { ...this.get(p) ?? {} };
      delete pm.id;
      const f = { ...pm, ...this._map.get(schema) };
      return Object.keys(f).length ? f : undefined;
    }
    return this._map.get(schema);
  }
  has(schema) {
    return this._map.has(schema);
  }
}
function registry() {
  return new $ZodRegistry;
}
(_a2 = globalThis).__zod_globalRegistry ?? (_a2.__zod_globalRegistry = registry());
var globalRegistry = globalThis.__zod_globalRegistry;
// node_modules/zod/v4/core/api.js
function _string(Class, params) {
  return new Class({
    type: "string",
    ...normalizeParams(params)
  });
}
function _email(Class, params) {
  return new Class({
    type: "string",
    format: "email",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _guid(Class, params) {
  return new Class({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuid(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _uuidv4(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v4",
    ...normalizeParams(params)
  });
}
function _uuidv6(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v6",
    ...normalizeParams(params)
  });
}
function _uuidv7(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v7",
    ...normalizeParams(params)
  });
}
function _url(Class, params) {
  return new Class({
    type: "string",
    format: "url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _emoji2(Class, params) {
  return new Class({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _nanoid(Class, params) {
  return new Class({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid(Class, params) {
  return new Class({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cuid2(Class, params) {
  return new Class({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ulid(Class, params) {
  return new Class({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _xid(Class, params) {
  return new Class({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ksuid(Class, params) {
  return new Class({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv4(Class, params) {
  return new Class({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _ipv6(Class, params) {
  return new Class({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv4(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _cidrv6(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64(Class, params) {
  return new Class({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _base64url(Class, params) {
  return new Class({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _e164(Class, params) {
  return new Class({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _jwt(Class, params) {
  return new Class({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
function _isoDateTime(Class, params) {
  return new Class({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: false,
    local: false,
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDate(Class, params) {
  return new Class({
    type: "string",
    format: "date",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _isoTime(Class, params) {
  return new Class({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...normalizeParams(params)
  });
}
function _isoDuration(Class, params) {
  return new Class({
    type: "string",
    format: "duration",
    check: "string_format",
    ...normalizeParams(params)
  });
}
function _number(Class, params) {
  return new Class({
    type: "number",
    checks: [],
    ...normalizeParams(params)
  });
}
function _int(Class, params) {
  return new Class({
    type: "number",
    check: "number_format",
    abort: false,
    format: "safeint",
    ...normalizeParams(params)
  });
}
function _boolean(Class, params) {
  return new Class({
    type: "boolean",
    ...normalizeParams(params)
  });
}
function _unknown(Class) {
  return new Class({
    type: "unknown"
  });
}
function _never(Class, params) {
  return new Class({
    type: "never",
    ...normalizeParams(params)
  });
}
function _lt(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _lte(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _gt(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
function _gte(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
function _multipleOf(value, params) {
  return new $ZodCheckMultipleOf({
    check: "multiple_of",
    ...normalizeParams(params),
    value
  });
}
function _maxLength(maximum, params) {
  const ch = new $ZodCheckMaxLength({
    check: "max_length",
    ...normalizeParams(params),
    maximum
  });
  return ch;
}
function _minLength(minimum, params) {
  return new $ZodCheckMinLength({
    check: "min_length",
    ...normalizeParams(params),
    minimum
  });
}
function _length(length, params) {
  return new $ZodCheckLengthEquals({
    check: "length_equals",
    ...normalizeParams(params),
    length
  });
}
function _regex(pattern, params) {
  return new $ZodCheckRegex({
    check: "string_format",
    format: "regex",
    ...normalizeParams(params),
    pattern
  });
}
function _lowercase(params) {
  return new $ZodCheckLowerCase({
    check: "string_format",
    format: "lowercase",
    ...normalizeParams(params)
  });
}
function _uppercase(params) {
  return new $ZodCheckUpperCase({
    check: "string_format",
    format: "uppercase",
    ...normalizeParams(params)
  });
}
function _includes(includes, params) {
  return new $ZodCheckIncludes({
    check: "string_format",
    format: "includes",
    ...normalizeParams(params),
    includes
  });
}
function _startsWith(prefix, params) {
  return new $ZodCheckStartsWith({
    check: "string_format",
    format: "starts_with",
    ...normalizeParams(params),
    prefix
  });
}
function _endsWith(suffix, params) {
  return new $ZodCheckEndsWith({
    check: "string_format",
    format: "ends_with",
    ...normalizeParams(params),
    suffix
  });
}
function _overwrite(tx) {
  return new $ZodCheckOverwrite({
    check: "overwrite",
    tx
  });
}
function _normalize(form) {
  return _overwrite((input) => input.normalize(form));
}
function _trim() {
  return _overwrite((input) => input.trim());
}
function _toLowerCase() {
  return _overwrite((input) => input.toLowerCase());
}
function _toUpperCase() {
  return _overwrite((input) => input.toUpperCase());
}
function _slugify() {
  return _overwrite((input) => slugify(input));
}
function _array(Class, element, params) {
  return new Class({
    type: "array",
    element,
    ...normalizeParams(params)
  });
}
function _refine(Class, fn, _params) {
  const schema = new Class({
    type: "custom",
    check: "custom",
    fn,
    ...normalizeParams(_params)
  });
  return schema;
}
function _superRefine(fn, params) {
  const ch = _check((payload) => {
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, ch._zod.def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = ch);
        _issue.continue ?? (_issue.continue = !ch._zod.def.abort);
        payload.issues.push(issue(_issue));
      }
    };
    return fn(payload.value, payload);
  }, params);
  return ch;
}
function _check(fn, params) {
  const ch = new $ZodCheck({
    check: "custom",
    ...normalizeParams(params)
  });
  ch._zod.check = fn;
  return ch;
}
// node_modules/zod/v4/core/to-json-schema.js
function initializeContext(params) {
  let target = params?.target ?? "draft-2020-12";
  if (target === "draft-4")
    target = "draft-04";
  if (target === "draft-7")
    target = "draft-07";
  return {
    processors: params.processors ?? {},
    metadataRegistry: params?.metadata ?? globalRegistry,
    target,
    unrepresentable: params?.unrepresentable ?? "throw",
    override: params?.override ?? (() => {}),
    io: params?.io ?? "output",
    counter: 0,
    seen: new Map,
    cycles: params?.cycles ?? "ref",
    reused: params?.reused ?? "inline",
    external: params?.external ?? undefined
  };
}
function process(schema, ctx, _params = { path: [], schemaPath: [] }) {
  var _a;
  const def = schema._zod.def;
  const seen = ctx.seen.get(schema);
  if (seen) {
    seen.count++;
    const isCycle = _params.schemaPath.includes(schema);
    if (isCycle) {
      seen.cycle = _params.path;
    }
    return seen.schema;
  }
  const result = { schema: {}, count: 1, cycle: undefined, path: _params.path };
  ctx.seen.set(schema, result);
  const overrideSchema = schema._zod.toJSONSchema?.();
  if (overrideSchema) {
    result.schema = overrideSchema;
  } else {
    const params = {
      ..._params,
      schemaPath: [..._params.schemaPath, schema],
      path: _params.path
    };
    if (schema._zod.processJSONSchema) {
      schema._zod.processJSONSchema(ctx, result.schema, params);
    } else {
      const _json = result.schema;
      const processor = ctx.processors[def.type];
      if (!processor) {
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
      }
      processor(schema, ctx, _json, params);
    }
    const parent = schema._zod.parent;
    if (parent) {
      if (!result.ref)
        result.ref = parent;
      process(parent, ctx, params);
      ctx.seen.get(parent).isParent = true;
    }
  }
  const meta = ctx.metadataRegistry.get(schema);
  if (meta)
    Object.assign(result.schema, meta);
  if (ctx.io === "input" && isTransforming(schema)) {
    delete result.schema.examples;
    delete result.schema.default;
  }
  if (ctx.io === "input" && "_prefault" in result.schema)
    (_a = result.schema).default ?? (_a.default = result.schema._prefault);
  delete result.schema._prefault;
  const _result = ctx.seen.get(schema);
  return _result.schema;
}
function extractDefs(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const idToSchema = new Map;
  for (const entry of ctx.seen.entries()) {
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      const existing = idToSchema.get(id);
      if (existing && existing !== entry[0]) {
        throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      }
      idToSchema.set(id, entry[0]);
    }
  }
  const makeURI = (entry) => {
    const defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
    if (ctx.external) {
      const externalId = ctx.external.registry.get(entry[0])?.id;
      const uriGenerator = ctx.external.uri ?? ((id) => id);
      if (externalId) {
        return { ref: uriGenerator(externalId) };
      }
      const id = entry[1].defId ?? entry[1].schema.id ?? `schema${ctx.counter++}`;
      entry[1].defId = id;
      return { defId: id, ref: `${uriGenerator("__shared")}#/${defsSegment}/${id}` };
    }
    if (entry[1] === root) {
      return { ref: "#" };
    }
    const uriPrefix = `#`;
    const defUriPrefix = `${uriPrefix}/${defsSegment}/`;
    const defId = entry[1].schema.id ?? `__schema${ctx.counter++}`;
    return { defId, ref: defUriPrefix + defId };
  };
  const extractToDef = (entry) => {
    if (entry[1].schema.$ref) {
      return;
    }
    const seen = entry[1];
    const { ref, defId } = makeURI(entry);
    seen.def = { ...seen.schema };
    if (defId)
      seen.defId = defId;
    const schema = seen.schema;
    for (const key in schema) {
      delete schema[key];
    }
    schema.$ref = ref;
  };
  if (ctx.cycles === "throw") {
    for (const entry of ctx.seen.entries()) {
      const seen = entry[1];
      if (seen.cycle) {
        throw new Error("Cycle detected: " + `#/${seen.cycle?.join("/")}/<root>` + '\n\nSet the `cycles` parameter to `"ref"` to resolve cyclical schemas with defs.');
      }
    }
  }
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (schema === entry[0]) {
      extractToDef(entry);
      continue;
    }
    if (ctx.external) {
      const ext = ctx.external.registry.get(entry[0])?.id;
      if (schema !== entry[0] && ext) {
        extractToDef(entry);
        continue;
      }
    }
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      extractToDef(entry);
      continue;
    }
    if (seen.cycle) {
      extractToDef(entry);
      continue;
    }
    if (seen.count > 1) {
      if (ctx.reused === "ref") {
        extractToDef(entry);
        continue;
      }
    }
  }
}
function finalize(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const flattenRef = (zodSchema) => {
    const seen = ctx.seen.get(zodSchema);
    if (seen.ref === null)
      return;
    const schema = seen.def ?? seen.schema;
    const _cached = { ...schema };
    const ref = seen.ref;
    seen.ref = null;
    if (ref) {
      flattenRef(ref);
      const refSeen = ctx.seen.get(ref);
      const refSchema = refSeen.schema;
      if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0")) {
        schema.allOf = schema.allOf ?? [];
        schema.allOf.push(refSchema);
      } else {
        Object.assign(schema, refSchema);
      }
      Object.assign(schema, _cached);
      const isParentRef = zodSchema._zod.parent === ref;
      if (isParentRef) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (!(key in _cached)) {
            delete schema[key];
          }
        }
      }
      if (refSchema.$ref && refSeen.def) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (key in refSeen.def && JSON.stringify(schema[key]) === JSON.stringify(refSeen.def[key])) {
            delete schema[key];
          }
        }
      }
    }
    const parent = zodSchema._zod.parent;
    if (parent && parent !== ref) {
      flattenRef(parent);
      const parentSeen = ctx.seen.get(parent);
      if (parentSeen?.schema.$ref) {
        schema.$ref = parentSeen.schema.$ref;
        if (parentSeen.def) {
          for (const key in schema) {
            if (key === "$ref" || key === "allOf")
              continue;
            if (key in parentSeen.def && JSON.stringify(schema[key]) === JSON.stringify(parentSeen.def[key])) {
              delete schema[key];
            }
          }
        }
      }
    }
    ctx.override({
      zodSchema,
      jsonSchema: schema,
      path: seen.path ?? []
    });
  };
  for (const entry of [...ctx.seen.entries()].reverse()) {
    flattenRef(entry[0]);
  }
  const result = {};
  if (ctx.target === "draft-2020-12") {
    result.$schema = "https://json-schema.org/draft/2020-12/schema";
  } else if (ctx.target === "draft-07") {
    result.$schema = "http://json-schema.org/draft-07/schema#";
  } else if (ctx.target === "draft-04") {
    result.$schema = "http://json-schema.org/draft-04/schema#";
  } else if (ctx.target === "openapi-3.0") {}
  if (ctx.external?.uri) {
    const id = ctx.external.registry.get(schema)?.id;
    if (!id)
      throw new Error("Schema is missing an `id` property");
    result.$id = ctx.external.uri(id);
  }
  Object.assign(result, root.def ?? root.schema);
  const rootMetaId = ctx.metadataRegistry.get(schema)?.id;
  if (rootMetaId !== undefined && result.id === rootMetaId)
    delete result.id;
  const defs = ctx.external?.defs ?? {};
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (seen.def && seen.defId) {
      if (seen.def.id === seen.defId)
        delete seen.def.id;
      defs[seen.defId] = seen.def;
    }
  }
  if (ctx.external) {} else {
    if (Object.keys(defs).length > 0) {
      if (ctx.target === "draft-2020-12") {
        result.$defs = defs;
      } else {
        result.definitions = defs;
      }
    }
  }
  try {
    const finalized = JSON.parse(JSON.stringify(result));
    Object.defineProperty(finalized, "~standard", {
      value: {
        ...schema["~standard"],
        jsonSchema: {
          input: createStandardJSONSchemaMethod(schema, "input", ctx.processors),
          output: createStandardJSONSchemaMethod(schema, "output", ctx.processors)
        }
      },
      enumerable: false,
      writable: false
    });
    return finalized;
  } catch (_err) {
    throw new Error("Error converting schema to JSON.");
  }
}
function isTransforming(_schema, _ctx) {
  const ctx = _ctx ?? { seen: new Set };
  if (ctx.seen.has(_schema))
    return false;
  ctx.seen.add(_schema);
  const def = _schema._zod.def;
  if (def.type === "transform")
    return true;
  if (def.type === "array")
    return isTransforming(def.element, ctx);
  if (def.type === "set")
    return isTransforming(def.valueType, ctx);
  if (def.type === "lazy")
    return isTransforming(def.getter(), ctx);
  if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault") {
    return isTransforming(def.innerType, ctx);
  }
  if (def.type === "intersection") {
    return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
  }
  if (def.type === "record" || def.type === "map") {
    return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
  }
  if (def.type === "pipe") {
    if (_schema._zod.traits.has("$ZodCodec"))
      return true;
    return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
  }
  if (def.type === "object") {
    for (const key in def.shape) {
      if (isTransforming(def.shape[key], ctx))
        return true;
    }
    return false;
  }
  if (def.type === "union") {
    for (const option of def.options) {
      if (isTransforming(option, ctx))
        return true;
    }
    return false;
  }
  if (def.type === "tuple") {
    for (const item of def.items) {
      if (isTransforming(item, ctx))
        return true;
    }
    if (def.rest && isTransforming(def.rest, ctx))
      return true;
    return false;
  }
  return false;
}
var createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
  const ctx = initializeContext({ ...params, processors });
  process(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
var createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
  const { libraryOptions, target } = params ?? {};
  const ctx = initializeContext({ ...libraryOptions ?? {}, target, io, processors });
  process(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
// node_modules/zod/v4/core/json-schema-processors.js
var formatMap = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
};
var stringProcessor = (schema, ctx, _json, _params) => {
  const json = _json;
  json.type = "string";
  const { minimum, maximum, format, patterns, contentEncoding } = schema._zod.bag;
  if (typeof minimum === "number")
    json.minLength = minimum;
  if (typeof maximum === "number")
    json.maxLength = maximum;
  if (format) {
    json.format = formatMap[format] ?? format;
    if (json.format === "")
      delete json.format;
    if (format === "time") {
      delete json.format;
    }
  }
  if (contentEncoding)
    json.contentEncoding = contentEncoding;
  if (patterns && patterns.size > 0) {
    const regexes = [...patterns];
    if (regexes.length === 1)
      json.pattern = regexes[0].source;
    else if (regexes.length > 1) {
      json.allOf = [
        ...regexes.map((regex) => ({
          ...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {},
          pattern: regex.source
        }))
      ];
    }
  }
};
var numberProcessor = (schema, ctx, _json, _params) => {
  const json = _json;
  const { minimum, maximum, format, multipleOf, exclusiveMaximum, exclusiveMinimum } = schema._zod.bag;
  if (typeof format === "string" && format.includes("int"))
    json.type = "integer";
  else
    json.type = "number";
  const exMin = typeof exclusiveMinimum === "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY);
  const exMax = typeof exclusiveMaximum === "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY);
  const legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
  if (exMin) {
    if (legacy) {
      json.minimum = exclusiveMinimum;
      json.exclusiveMinimum = true;
    } else {
      json.exclusiveMinimum = exclusiveMinimum;
    }
  } else if (typeof minimum === "number") {
    json.minimum = minimum;
  }
  if (exMax) {
    if (legacy) {
      json.maximum = exclusiveMaximum;
      json.exclusiveMaximum = true;
    } else {
      json.exclusiveMaximum = exclusiveMaximum;
    }
  } else if (typeof maximum === "number") {
    json.maximum = maximum;
  }
  if (typeof multipleOf === "number")
    json.multipleOf = multipleOf;
};
var booleanProcessor = (_schema, _ctx, json, _params) => {
  json.type = "boolean";
};
var neverProcessor = (_schema, _ctx, json, _params) => {
  json.not = {};
};
var unknownProcessor = (_schema, _ctx, _json, _params) => {};
var enumProcessor = (schema, _ctx, json, _params) => {
  const def = schema._zod.def;
  const values = getEnumValues(def.entries);
  if (values.every((v) => typeof v === "number"))
    json.type = "number";
  if (values.every((v) => typeof v === "string"))
    json.type = "string";
  json.enum = values;
};
var customProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Custom types cannot be represented in JSON Schema");
  }
};
var transformProcessor = (_schema, ctx, _json, _params) => {
  if (ctx.unrepresentable === "throw") {
    throw new Error("Transforms cannot be represented in JSON Schema");
  }
};
var arrayProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  const { minimum, maximum } = schema._zod.bag;
  if (typeof minimum === "number")
    json.minItems = minimum;
  if (typeof maximum === "number")
    json.maxItems = maximum;
  json.type = "array";
  json.items = process(def.element, ctx, {
    ...params,
    path: [...params.path, "items"]
  });
};
var objectProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  json.type = "object";
  json.properties = {};
  const shape = def.shape;
  for (const key in shape) {
    json.properties[key] = process(shape[key], ctx, {
      ...params,
      path: [...params.path, "properties", key]
    });
  }
  const allKeys = new Set(Object.keys(shape));
  const requiredKeys = new Set([...allKeys].filter((key) => {
    const v = def.shape[key]._zod;
    if (ctx.io === "input") {
      return v.optin === undefined;
    } else {
      return v.optout === undefined;
    }
  }));
  if (requiredKeys.size > 0) {
    json.required = Array.from(requiredKeys);
  }
  if (def.catchall?._zod.def.type === "never") {
    json.additionalProperties = false;
  } else if (!def.catchall) {
    if (ctx.io === "output")
      json.additionalProperties = false;
  } else if (def.catchall) {
    json.additionalProperties = process(def.catchall, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
};
var unionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const isExclusive = def.inclusive === false;
  const options = def.options.map((x, i) => process(x, ctx, {
    ...params,
    path: [...params.path, isExclusive ? "oneOf" : "anyOf", i]
  }));
  if (isExclusive) {
    json.oneOf = options;
  } else {
    json.anyOf = options;
  }
};
var intersectionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const a = process(def.left, ctx, {
    ...params,
    path: [...params.path, "allOf", 0]
  });
  const b = process(def.right, ctx, {
    ...params,
    path: [...params.path, "allOf", 1]
  });
  const isSimpleIntersection = (val) => ("allOf" in val) && Object.keys(val).length === 1;
  const allOf = [
    ...isSimpleIntersection(a) ? a.allOf : [a],
    ...isSimpleIntersection(b) ? b.allOf : [b]
  ];
  json.allOf = allOf;
};
var nullableProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const inner = process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  if (ctx.target === "openapi-3.0") {
    seen.ref = def.innerType;
    json.nullable = true;
  } else {
    json.anyOf = [inner, { type: "null" }];
  }
};
var nonoptionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var defaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json.default = JSON.parse(JSON.stringify(def.defaultValue));
};
var prefaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  if (ctx.io === "input")
    json._prefault = JSON.parse(JSON.stringify(def.defaultValue));
};
var catchProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  let catchValue;
  try {
    catchValue = def.catchValue(undefined);
  } catch {
    throw new Error("Dynamic catch values are not supported in JSON Schema");
  }
  json.default = catchValue;
};
var pipeProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  const inIsTransform = def.in._zod.traits.has("$ZodTransform");
  const innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
  process(innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = innerType;
};
var readonlyProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json.readOnly = true;
};
var optionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  process(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
// node_modules/zod/v4/classic/iso.js
var ZodISODateTime = /* @__PURE__ */ $constructor("ZodISODateTime", (inst, def) => {
  $ZodISODateTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function datetime2(params) {
  return _isoDateTime(ZodISODateTime, params);
}
var ZodISODate = /* @__PURE__ */ $constructor("ZodISODate", (inst, def) => {
  $ZodISODate.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function date2(params) {
  return _isoDate(ZodISODate, params);
}
var ZodISOTime = /* @__PURE__ */ $constructor("ZodISOTime", (inst, def) => {
  $ZodISOTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function time2(params) {
  return _isoTime(ZodISOTime, params);
}
var ZodISODuration = /* @__PURE__ */ $constructor("ZodISODuration", (inst, def) => {
  $ZodISODuration.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function duration2(params) {
  return _isoDuration(ZodISODuration, params);
}

// node_modules/zod/v4/classic/errors.js
var initializer2 = (inst, issues) => {
  $ZodError.init(inst, issues);
  inst.name = "ZodError";
  Object.defineProperties(inst, {
    format: {
      value: (mapper) => formatError(inst, mapper)
    },
    flatten: {
      value: (mapper) => flattenError(inst, mapper)
    },
    addIssue: {
      value: (issue) => {
        inst.issues.push(issue);
        inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
      }
    },
    addIssues: {
      value: (issues) => {
        inst.issues.push(...issues);
        inst.message = JSON.stringify(inst.issues, jsonStringifyReplacer, 2);
      }
    },
    isEmpty: {
      get() {
        return inst.issues.length === 0;
      }
    }
  });
};
var ZodRealError = /* @__PURE__ */ $constructor("ZodError", initializer2, {
  Parent: Error
});

// node_modules/zod/v4/classic/parse.js
var parse3 = /* @__PURE__ */ _parse(ZodRealError);
var parseAsync2 = /* @__PURE__ */ _parseAsync(ZodRealError);
var safeParse2 = /* @__PURE__ */ _safeParse(ZodRealError);
var safeParseAsync2 = /* @__PURE__ */ _safeParseAsync(ZodRealError);
var encode = /* @__PURE__ */ _encode(ZodRealError);
var decode = /* @__PURE__ */ _decode(ZodRealError);
var encodeAsync = /* @__PURE__ */ _encodeAsync(ZodRealError);
var decodeAsync = /* @__PURE__ */ _decodeAsync(ZodRealError);
var safeEncode = /* @__PURE__ */ _safeEncode(ZodRealError);
var safeDecode = /* @__PURE__ */ _safeDecode(ZodRealError);
var safeEncodeAsync = /* @__PURE__ */ _safeEncodeAsync(ZodRealError);
var safeDecodeAsync = /* @__PURE__ */ _safeDecodeAsync(ZodRealError);

// node_modules/zod/v4/classic/schemas.js
var _installedGroups = /* @__PURE__ */ new WeakMap;
function _installLazyMethods(inst, group, methods) {
  const proto = Object.getPrototypeOf(inst);
  let installed = _installedGroups.get(proto);
  if (!installed) {
    installed = new Set;
    _installedGroups.set(proto, installed);
  }
  if (installed.has(group))
    return;
  installed.add(group);
  for (const key in methods) {
    const fn = methods[key];
    Object.defineProperty(proto, key, {
      configurable: true,
      enumerable: false,
      get() {
        const bound = fn.bind(this);
        Object.defineProperty(this, key, {
          configurable: true,
          writable: true,
          enumerable: true,
          value: bound
        });
        return bound;
      },
      set(v) {
        Object.defineProperty(this, key, {
          configurable: true,
          writable: true,
          enumerable: true,
          value: v
        });
      }
    });
  }
}
var ZodType = /* @__PURE__ */ $constructor("ZodType", (inst, def) => {
  $ZodType.init(inst, def);
  Object.assign(inst["~standard"], {
    jsonSchema: {
      input: createStandardJSONSchemaMethod(inst, "input"),
      output: createStandardJSONSchemaMethod(inst, "output")
    }
  });
  inst.toJSONSchema = createToJSONSchemaMethod(inst, {});
  inst.def = def;
  inst.type = def.type;
  Object.defineProperty(inst, "_def", { value: def });
  inst.parse = (data, params) => parse3(inst, data, params, { callee: inst.parse });
  inst.safeParse = (data, params) => safeParse2(inst, data, params);
  inst.parseAsync = async (data, params) => parseAsync2(inst, data, params, { callee: inst.parseAsync });
  inst.safeParseAsync = async (data, params) => safeParseAsync2(inst, data, params);
  inst.spa = inst.safeParseAsync;
  inst.encode = (data, params) => encode(inst, data, params);
  inst.decode = (data, params) => decode(inst, data, params);
  inst.encodeAsync = async (data, params) => encodeAsync(inst, data, params);
  inst.decodeAsync = async (data, params) => decodeAsync(inst, data, params);
  inst.safeEncode = (data, params) => safeEncode(inst, data, params);
  inst.safeDecode = (data, params) => safeDecode(inst, data, params);
  inst.safeEncodeAsync = async (data, params) => safeEncodeAsync(inst, data, params);
  inst.safeDecodeAsync = async (data, params) => safeDecodeAsync(inst, data, params);
  _installLazyMethods(inst, "ZodType", {
    check(...chks) {
      const def = this.def;
      return this.clone(mergeDefs(def, {
        checks: [
          ...def.checks ?? [],
          ...chks.map((ch) => typeof ch === "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)
        ]
      }), { parent: true });
    },
    with(...chks) {
      return this.check(...chks);
    },
    clone(def, params) {
      return clone(this, def, params);
    },
    brand() {
      return this;
    },
    register(reg, meta) {
      reg.add(this, meta);
      return this;
    },
    refine(check, params) {
      return this.check(refine(check, params));
    },
    superRefine(refinement, params) {
      return this.check(superRefine(refinement, params));
    },
    overwrite(fn) {
      return this.check(_overwrite(fn));
    },
    optional() {
      return optional(this);
    },
    exactOptional() {
      return exactOptional(this);
    },
    nullable() {
      return nullable(this);
    },
    nullish() {
      return optional(nullable(this));
    },
    nonoptional(params) {
      return nonoptional(this, params);
    },
    array() {
      return array(this);
    },
    or(arg) {
      return union([this, arg]);
    },
    and(arg) {
      return intersection(this, arg);
    },
    transform(tx) {
      return pipe(this, transform(tx));
    },
    default(d) {
      return _default(this, d);
    },
    prefault(d) {
      return prefault(this, d);
    },
    catch(params) {
      return _catch(this, params);
    },
    pipe(target) {
      return pipe(this, target);
    },
    readonly() {
      return readonly(this);
    },
    describe(description) {
      const cl = this.clone();
      globalRegistry.add(cl, { description });
      return cl;
    },
    meta(...args) {
      if (args.length === 0)
        return globalRegistry.get(this);
      const cl = this.clone();
      globalRegistry.add(cl, args[0]);
      return cl;
    },
    isOptional() {
      return this.safeParse(undefined).success;
    },
    isNullable() {
      return this.safeParse(null).success;
    },
    apply(fn) {
      return fn(this);
    }
  });
  Object.defineProperty(inst, "description", {
    get() {
      return globalRegistry.get(inst)?.description;
    },
    configurable: true
  });
  return inst;
});
var _ZodString = /* @__PURE__ */ $constructor("_ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => stringProcessor(inst, ctx, json, params);
  const bag = inst._zod.bag;
  inst.format = bag.format ?? null;
  inst.minLength = bag.minimum ?? null;
  inst.maxLength = bag.maximum ?? null;
  _installLazyMethods(inst, "_ZodString", {
    regex(...args) {
      return this.check(_regex(...args));
    },
    includes(...args) {
      return this.check(_includes(...args));
    },
    startsWith(...args) {
      return this.check(_startsWith(...args));
    },
    endsWith(...args) {
      return this.check(_endsWith(...args));
    },
    min(...args) {
      return this.check(_minLength(...args));
    },
    max(...args) {
      return this.check(_maxLength(...args));
    },
    length(...args) {
      return this.check(_length(...args));
    },
    nonempty(...args) {
      return this.check(_minLength(1, ...args));
    },
    lowercase(params) {
      return this.check(_lowercase(params));
    },
    uppercase(params) {
      return this.check(_uppercase(params));
    },
    trim() {
      return this.check(_trim());
    },
    normalize(...args) {
      return this.check(_normalize(...args));
    },
    toLowerCase() {
      return this.check(_toLowerCase());
    },
    toUpperCase() {
      return this.check(_toUpperCase());
    },
    slugify() {
      return this.check(_slugify());
    }
  });
});
var ZodString = /* @__PURE__ */ $constructor("ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  _ZodString.init(inst, def);
  inst.email = (params) => inst.check(_email(ZodEmail, params));
  inst.url = (params) => inst.check(_url(ZodURL, params));
  inst.jwt = (params) => inst.check(_jwt(ZodJWT, params));
  inst.emoji = (params) => inst.check(_emoji2(ZodEmoji, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.uuid = (params) => inst.check(_uuid(ZodUUID, params));
  inst.uuidv4 = (params) => inst.check(_uuidv4(ZodUUID, params));
  inst.uuidv6 = (params) => inst.check(_uuidv6(ZodUUID, params));
  inst.uuidv7 = (params) => inst.check(_uuidv7(ZodUUID, params));
  inst.nanoid = (params) => inst.check(_nanoid(ZodNanoID, params));
  inst.guid = (params) => inst.check(_guid(ZodGUID, params));
  inst.cuid = (params) => inst.check(_cuid(ZodCUID, params));
  inst.cuid2 = (params) => inst.check(_cuid2(ZodCUID2, params));
  inst.ulid = (params) => inst.check(_ulid(ZodULID, params));
  inst.base64 = (params) => inst.check(_base64(ZodBase64, params));
  inst.base64url = (params) => inst.check(_base64url(ZodBase64URL, params));
  inst.xid = (params) => inst.check(_xid(ZodXID, params));
  inst.ksuid = (params) => inst.check(_ksuid(ZodKSUID, params));
  inst.ipv4 = (params) => inst.check(_ipv4(ZodIPv4, params));
  inst.ipv6 = (params) => inst.check(_ipv6(ZodIPv6, params));
  inst.cidrv4 = (params) => inst.check(_cidrv4(ZodCIDRv4, params));
  inst.cidrv6 = (params) => inst.check(_cidrv6(ZodCIDRv6, params));
  inst.e164 = (params) => inst.check(_e164(ZodE164, params));
  inst.datetime = (params) => inst.check(datetime2(params));
  inst.date = (params) => inst.check(date2(params));
  inst.time = (params) => inst.check(time2(params));
  inst.duration = (params) => inst.check(duration2(params));
});
function string2(params) {
  return _string(ZodString, params);
}
var ZodStringFormat = /* @__PURE__ */ $constructor("ZodStringFormat", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  _ZodString.init(inst, def);
});
var ZodEmail = /* @__PURE__ */ $constructor("ZodEmail", (inst, def) => {
  $ZodEmail.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodGUID = /* @__PURE__ */ $constructor("ZodGUID", (inst, def) => {
  $ZodGUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodUUID = /* @__PURE__ */ $constructor("ZodUUID", (inst, def) => {
  $ZodUUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodURL = /* @__PURE__ */ $constructor("ZodURL", (inst, def) => {
  $ZodURL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodEmoji = /* @__PURE__ */ $constructor("ZodEmoji", (inst, def) => {
  $ZodEmoji.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNanoID = /* @__PURE__ */ $constructor("ZodNanoID", (inst, def) => {
  $ZodNanoID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID = /* @__PURE__ */ $constructor("ZodCUID", (inst, def) => {
  $ZodCUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID2 = /* @__PURE__ */ $constructor("ZodCUID2", (inst, def) => {
  $ZodCUID2.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodULID = /* @__PURE__ */ $constructor("ZodULID", (inst, def) => {
  $ZodULID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodXID = /* @__PURE__ */ $constructor("ZodXID", (inst, def) => {
  $ZodXID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodKSUID = /* @__PURE__ */ $constructor("ZodKSUID", (inst, def) => {
  $ZodKSUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv4 = /* @__PURE__ */ $constructor("ZodIPv4", (inst, def) => {
  $ZodIPv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv6 = /* @__PURE__ */ $constructor("ZodIPv6", (inst, def) => {
  $ZodIPv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv4 = /* @__PURE__ */ $constructor("ZodCIDRv4", (inst, def) => {
  $ZodCIDRv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv6 = /* @__PURE__ */ $constructor("ZodCIDRv6", (inst, def) => {
  $ZodCIDRv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64 = /* @__PURE__ */ $constructor("ZodBase64", (inst, def) => {
  $ZodBase64.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64URL = /* @__PURE__ */ $constructor("ZodBase64URL", (inst, def) => {
  $ZodBase64URL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodE164 = /* @__PURE__ */ $constructor("ZodE164", (inst, def) => {
  $ZodE164.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodJWT = /* @__PURE__ */ $constructor("ZodJWT", (inst, def) => {
  $ZodJWT.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNumber = /* @__PURE__ */ $constructor("ZodNumber", (inst, def) => {
  $ZodNumber.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => numberProcessor(inst, ctx, json, params);
  _installLazyMethods(inst, "ZodNumber", {
    gt(value, params) {
      return this.check(_gt(value, params));
    },
    gte(value, params) {
      return this.check(_gte(value, params));
    },
    min(value, params) {
      return this.check(_gte(value, params));
    },
    lt(value, params) {
      return this.check(_lt(value, params));
    },
    lte(value, params) {
      return this.check(_lte(value, params));
    },
    max(value, params) {
      return this.check(_lte(value, params));
    },
    int(params) {
      return this.check(int(params));
    },
    safe(params) {
      return this.check(int(params));
    },
    positive(params) {
      return this.check(_gt(0, params));
    },
    nonnegative(params) {
      return this.check(_gte(0, params));
    },
    negative(params) {
      return this.check(_lt(0, params));
    },
    nonpositive(params) {
      return this.check(_lte(0, params));
    },
    multipleOf(value, params) {
      return this.check(_multipleOf(value, params));
    },
    step(value, params) {
      return this.check(_multipleOf(value, params));
    },
    finite() {
      return this;
    }
  });
  const bag = inst._zod.bag;
  inst.minValue = Math.max(bag.minimum ?? Number.NEGATIVE_INFINITY, bag.exclusiveMinimum ?? Number.NEGATIVE_INFINITY) ?? null;
  inst.maxValue = Math.min(bag.maximum ?? Number.POSITIVE_INFINITY, bag.exclusiveMaximum ?? Number.POSITIVE_INFINITY) ?? null;
  inst.isInt = (bag.format ?? "").includes("int") || Number.isSafeInteger(bag.multipleOf ?? 0.5);
  inst.isFinite = true;
  inst.format = bag.format ?? null;
});
function number2(params) {
  return _number(ZodNumber, params);
}
var ZodNumberFormat = /* @__PURE__ */ $constructor("ZodNumberFormat", (inst, def) => {
  $ZodNumberFormat.init(inst, def);
  ZodNumber.init(inst, def);
});
function int(params) {
  return _int(ZodNumberFormat, params);
}
var ZodBoolean = /* @__PURE__ */ $constructor("ZodBoolean", (inst, def) => {
  $ZodBoolean.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => booleanProcessor(inst, ctx, json, params);
});
function boolean2(params) {
  return _boolean(ZodBoolean, params);
}
var ZodUnknown = /* @__PURE__ */ $constructor("ZodUnknown", (inst, def) => {
  $ZodUnknown.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unknownProcessor(inst, ctx, json, params);
});
function unknown() {
  return _unknown(ZodUnknown);
}
var ZodNever = /* @__PURE__ */ $constructor("ZodNever", (inst, def) => {
  $ZodNever.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => neverProcessor(inst, ctx, json, params);
});
function never(params) {
  return _never(ZodNever, params);
}
var ZodArray = /* @__PURE__ */ $constructor("ZodArray", (inst, def) => {
  $ZodArray.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => arrayProcessor(inst, ctx, json, params);
  inst.element = def.element;
  _installLazyMethods(inst, "ZodArray", {
    min(n, params) {
      return this.check(_minLength(n, params));
    },
    nonempty(params) {
      return this.check(_minLength(1, params));
    },
    max(n, params) {
      return this.check(_maxLength(n, params));
    },
    length(n, params) {
      return this.check(_length(n, params));
    },
    unwrap() {
      return this.element;
    }
  });
});
function array(element, params) {
  return _array(ZodArray, element, params);
}
var ZodObject = /* @__PURE__ */ $constructor("ZodObject", (inst, def) => {
  $ZodObjectJIT.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => objectProcessor(inst, ctx, json, params);
  defineLazy(inst, "shape", () => {
    return def.shape;
  });
  _installLazyMethods(inst, "ZodObject", {
    keyof() {
      return _enum(Object.keys(this._zod.def.shape));
    },
    catchall(catchall) {
      return this.clone({ ...this._zod.def, catchall });
    },
    passthrough() {
      return this.clone({ ...this._zod.def, catchall: unknown() });
    },
    loose() {
      return this.clone({ ...this._zod.def, catchall: unknown() });
    },
    strict() {
      return this.clone({ ...this._zod.def, catchall: never() });
    },
    strip() {
      return this.clone({ ...this._zod.def, catchall: undefined });
    },
    extend(incoming) {
      return extend(this, incoming);
    },
    safeExtend(incoming) {
      return safeExtend(this, incoming);
    },
    merge(other) {
      return merge(this, other);
    },
    pick(mask) {
      return pick(this, mask);
    },
    omit(mask) {
      return omit(this, mask);
    },
    partial(...args) {
      return partial(ZodOptional, this, args[0]);
    },
    required(...args) {
      return required(ZodNonOptional, this, args[0]);
    }
  });
});
function object(shape, params) {
  const def = {
    type: "object",
    shape: shape ?? {},
    ...normalizeParams(params)
  };
  return new ZodObject(def);
}
var ZodUnion = /* @__PURE__ */ $constructor("ZodUnion", (inst, def) => {
  $ZodUnion.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unionProcessor(inst, ctx, json, params);
  inst.options = def.options;
});
function union(options, params) {
  return new ZodUnion({
    type: "union",
    options,
    ...normalizeParams(params)
  });
}
var ZodIntersection = /* @__PURE__ */ $constructor("ZodIntersection", (inst, def) => {
  $ZodIntersection.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => intersectionProcessor(inst, ctx, json, params);
});
function intersection(left, right) {
  return new ZodIntersection({
    type: "intersection",
    left,
    right
  });
}
var ZodEnum = /* @__PURE__ */ $constructor("ZodEnum", (inst, def) => {
  $ZodEnum.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => enumProcessor(inst, ctx, json, params);
  inst.enum = def.entries;
  inst.options = Object.values(def.entries);
  const keys = new Set(Object.keys(def.entries));
  inst.extract = (values, params) => {
    const newEntries = {};
    for (const value of values) {
      if (keys.has(value)) {
        newEntries[value] = def.entries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
  inst.exclude = (values, params) => {
    const newEntries = { ...def.entries };
    for (const value of values) {
      if (keys.has(value)) {
        delete newEntries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
});
function _enum(values, params) {
  const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
  return new ZodEnum({
    type: "enum",
    entries,
    ...normalizeParams(params)
  });
}
var ZodTransform = /* @__PURE__ */ $constructor("ZodTransform", (inst, def) => {
  $ZodTransform.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => transformProcessor(inst, ctx, json, params);
  inst._zod.parse = (payload, _ctx) => {
    if (_ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        _issue.input ?? (_issue.input = payload.value);
        _issue.inst ?? (_issue.inst = inst);
        payload.issues.push(issue(_issue));
      }
    };
    const output = def.transform(payload.value, payload);
    if (output instanceof Promise) {
      return output.then((output) => {
        payload.value = output;
        payload.fallback = true;
        return payload;
      });
    }
    payload.value = output;
    payload.fallback = true;
    return payload;
  };
});
function transform(fn) {
  return new ZodTransform({
    type: "transform",
    transform: fn
  });
}
var ZodOptional = /* @__PURE__ */ $constructor("ZodOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function optional(innerType) {
  return new ZodOptional({
    type: "optional",
    innerType
  });
}
var ZodExactOptional = /* @__PURE__ */ $constructor("ZodExactOptional", (inst, def) => {
  $ZodExactOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function exactOptional(innerType) {
  return new ZodExactOptional({
    type: "optional",
    innerType
  });
}
var ZodNullable = /* @__PURE__ */ $constructor("ZodNullable", (inst, def) => {
  $ZodNullable.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nullableProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nullable(innerType) {
  return new ZodNullable({
    type: "nullable",
    innerType
  });
}
var ZodDefault = /* @__PURE__ */ $constructor("ZodDefault", (inst, def) => {
  $ZodDefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => defaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeDefault = inst.unwrap;
});
function _default(innerType, defaultValue) {
  return new ZodDefault({
    type: "default",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodPrefault = /* @__PURE__ */ $constructor("ZodPrefault", (inst, def) => {
  $ZodPrefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => prefaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function prefault(innerType, defaultValue) {
  return new ZodPrefault({
    type: "prefault",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodNonOptional = /* @__PURE__ */ $constructor("ZodNonOptional", (inst, def) => {
  $ZodNonOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nonoptionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nonoptional(innerType, params) {
  return new ZodNonOptional({
    type: "nonoptional",
    innerType,
    ...normalizeParams(params)
  });
}
var ZodCatch = /* @__PURE__ */ $constructor("ZodCatch", (inst, def) => {
  $ZodCatch.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => catchProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeCatch = inst.unwrap;
});
function _catch(innerType, catchValue) {
  return new ZodCatch({
    type: "catch",
    innerType,
    catchValue: typeof catchValue === "function" ? catchValue : () => catchValue
  });
}
var ZodPipe = /* @__PURE__ */ $constructor("ZodPipe", (inst, def) => {
  $ZodPipe.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => pipeProcessor(inst, ctx, json, params);
  inst.in = def.in;
  inst.out = def.out;
});
function pipe(in_, out) {
  return new ZodPipe({
    type: "pipe",
    in: in_,
    out
  });
}
var ZodReadonly = /* @__PURE__ */ $constructor("ZodReadonly", (inst, def) => {
  $ZodReadonly.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => readonlyProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function readonly(innerType) {
  return new ZodReadonly({
    type: "readonly",
    innerType
  });
}
var ZodCustom = /* @__PURE__ */ $constructor("ZodCustom", (inst, def) => {
  $ZodCustom.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => customProcessor(inst, ctx, json, params);
});
function refine(fn, _params = {}) {
  return _refine(ZodCustom, fn, _params);
}
function superRefine(fn, params) {
  return _superRefine(fn, params);
}
// shims/space-sdk.mjs
function defineAction(def) {
  if (!def || typeof def.handler !== "function") {
    throw new Error("defineAction: handler is required");
  }
  return { __oogiriAction: true, ...def };
}

// node_modules/drizzle-orm/entity.js
var entityKind = Symbol.for("drizzle:entityKind");
var hasOwnEntityKind = Symbol.for("drizzle:hasOwnEntityKind");
function is(value, type) {
  if (!value || typeof value !== "object") {
    return false;
  }
  if (value instanceof type) {
    return true;
  }
  if (!Object.prototype.hasOwnProperty.call(type, entityKind)) {
    throw new Error(`Class "${type.name ?? "<unknown>"}" doesn't look like a Drizzle entity. If this is incorrect and the class is provided by Drizzle, please report this as a bug.`);
  }
  let cls = Object.getPrototypeOf(value).constructor;
  if (cls) {
    while (cls) {
      if (entityKind in cls && cls[entityKind] === type[entityKind]) {
        return true;
      }
      cls = Object.getPrototypeOf(cls);
    }
  }
  return false;
}

// node_modules/drizzle-orm/column.js
class Column {
  constructor(table, config) {
    this.table = table;
    this.config = config;
    this.name = config.name;
    this.keyAsName = config.keyAsName;
    this.notNull = config.notNull;
    this.default = config.default;
    this.defaultFn = config.defaultFn;
    this.onUpdateFn = config.onUpdateFn;
    this.hasDefault = config.hasDefault;
    this.primary = config.primaryKey;
    this.isUnique = config.isUnique;
    this.uniqueName = config.uniqueName;
    this.uniqueType = config.uniqueType;
    this.dataType = config.dataType;
    this.columnType = config.columnType;
    this.generated = config.generated;
    this.generatedIdentity = config.generatedIdentity;
  }
  static [entityKind] = "Column";
  name;
  keyAsName;
  primary;
  notNull;
  default;
  defaultFn;
  onUpdateFn;
  hasDefault;
  isUnique;
  uniqueName;
  uniqueType;
  dataType;
  columnType;
  enumValues = undefined;
  generated = undefined;
  generatedIdentity = undefined;
  config;
  mapFromDriverValue(value) {
    return value;
  }
  mapToDriverValue(value) {
    return value;
  }
  shouldDisableInsert() {
    return this.config.generated !== undefined && this.config.generated.type !== "byDefault";
  }
}

// node_modules/drizzle-orm/column-builder.js
class ColumnBuilder {
  static [entityKind] = "ColumnBuilder";
  config;
  constructor(name, dataType, columnType) {
    this.config = {
      name,
      keyAsName: name === "",
      notNull: false,
      default: undefined,
      hasDefault: false,
      primaryKey: false,
      isUnique: false,
      uniqueName: undefined,
      uniqueType: undefined,
      dataType,
      columnType,
      generated: undefined
    };
  }
  $type() {
    return this;
  }
  notNull() {
    this.config.notNull = true;
    return this;
  }
  default(value) {
    this.config.default = value;
    this.config.hasDefault = true;
    return this;
  }
  $defaultFn(fn) {
    this.config.defaultFn = fn;
    this.config.hasDefault = true;
    return this;
  }
  $default = this.$defaultFn;
  $onUpdateFn(fn) {
    this.config.onUpdateFn = fn;
    this.config.hasDefault = true;
    return this;
  }
  $onUpdate = this.$onUpdateFn;
  primaryKey() {
    this.config.primaryKey = true;
    this.config.notNull = true;
    return this;
  }
  setName(name) {
    if (this.config.name !== "")
      return;
    this.config.name = name;
  }
}

// node_modules/drizzle-orm/table.utils.js
var TableName = Symbol.for("drizzle:Name");

// node_modules/drizzle-orm/tracing-utils.js
function iife(fn, ...args) {
  return fn(...args);
}

// node_modules/drizzle-orm/pg-core/columns/enum.js
var isPgEnumSym = Symbol.for("drizzle:isPgEnum");
function isPgEnum(obj) {
  return !!obj && typeof obj === "function" && isPgEnumSym in obj && obj[isPgEnumSym] === true;
}

// node_modules/drizzle-orm/subquery.js
class Subquery {
  static [entityKind] = "Subquery";
  constructor(sql, fields, alias, isWith = false, usedTables = []) {
    this._ = {
      brand: "Subquery",
      sql,
      selectedFields: fields,
      alias,
      isWith,
      usedTables
    };
  }
}

// node_modules/drizzle-orm/version.js
var version2 = "0.45.2";

// node_modules/drizzle-orm/tracing.js
var otel;
var rawTracer;
var tracer = {
  startActiveSpan(name, fn) {
    if (!otel) {
      return fn();
    }
    if (!rawTracer) {
      rawTracer = otel.trace.getTracer("drizzle-orm", version2);
    }
    return iife((otel2, rawTracer2) => rawTracer2.startActiveSpan(name, (span) => {
      try {
        return fn(span);
      } catch (e) {
        span.setStatus({
          code: otel2.SpanStatusCode.ERROR,
          message: e instanceof Error ? e.message : "Unknown error"
        });
        throw e;
      } finally {
        span.end();
      }
    }), otel, rawTracer);
  }
};

// node_modules/drizzle-orm/view-common.js
var ViewBaseConfig = Symbol.for("drizzle:ViewBaseConfig");

// node_modules/drizzle-orm/table.js
var Schema = Symbol.for("drizzle:Schema");
var Columns = Symbol.for("drizzle:Columns");
var ExtraConfigColumns = Symbol.for("drizzle:ExtraConfigColumns");
var OriginalName = Symbol.for("drizzle:OriginalName");
var BaseName = Symbol.for("drizzle:BaseName");
var IsAlias = Symbol.for("drizzle:IsAlias");
var ExtraConfigBuilder = Symbol.for("drizzle:ExtraConfigBuilder");
var IsDrizzleTable = Symbol.for("drizzle:IsDrizzleTable");

class Table {
  static [entityKind] = "Table";
  static Symbol = {
    Name: TableName,
    Schema,
    OriginalName,
    Columns,
    ExtraConfigColumns,
    BaseName,
    IsAlias,
    ExtraConfigBuilder
  };
  [TableName];
  [OriginalName];
  [Schema];
  [Columns];
  [ExtraConfigColumns];
  [BaseName];
  [IsAlias] = false;
  [IsDrizzleTable] = true;
  [ExtraConfigBuilder] = undefined;
  constructor(name, schema, baseName) {
    this[TableName] = this[OriginalName] = name;
    this[Schema] = schema;
    this[BaseName] = baseName;
  }
}

// node_modules/drizzle-orm/sql/sql.js
function isSQLWrapper(value) {
  return value !== null && value !== undefined && typeof value.getSQL === "function";
}
function mergeQueries(queries) {
  const result = { sql: "", params: [] };
  for (const query of queries) {
    result.sql += query.sql;
    result.params.push(...query.params);
    if (query.typings?.length) {
      if (!result.typings) {
        result.typings = [];
      }
      result.typings.push(...query.typings);
    }
  }
  return result;
}

class StringChunk {
  static [entityKind] = "StringChunk";
  value;
  constructor(value) {
    this.value = Array.isArray(value) ? value : [value];
  }
  getSQL() {
    return new SQL([this]);
  }
}

class SQL {
  constructor(queryChunks) {
    this.queryChunks = queryChunks;
    for (const chunk of queryChunks) {
      if (is(chunk, Table)) {
        const schemaName = chunk[Table.Symbol.Schema];
        this.usedTables.push(schemaName === undefined ? chunk[Table.Symbol.Name] : schemaName + "." + chunk[Table.Symbol.Name]);
      }
    }
  }
  static [entityKind] = "SQL";
  decoder = noopDecoder;
  shouldInlineParams = false;
  usedTables = [];
  append(query) {
    this.queryChunks.push(...query.queryChunks);
    return this;
  }
  toQuery(config) {
    return tracer.startActiveSpan("drizzle.buildSQL", (span) => {
      const query = this.buildQueryFromSourceParams(this.queryChunks, config);
      span?.setAttributes({
        "drizzle.query.text": query.sql,
        "drizzle.query.params": JSON.stringify(query.params)
      });
      return query;
    });
  }
  buildQueryFromSourceParams(chunks, _config) {
    const config = Object.assign({}, _config, {
      inlineParams: _config.inlineParams || this.shouldInlineParams,
      paramStartIndex: _config.paramStartIndex || { value: 0 }
    });
    const {
      casing,
      escapeName,
      escapeParam,
      prepareTyping,
      inlineParams,
      paramStartIndex
    } = config;
    return mergeQueries(chunks.map((chunk) => {
      if (is(chunk, StringChunk)) {
        return { sql: chunk.value.join(""), params: [] };
      }
      if (is(chunk, Name)) {
        return { sql: escapeName(chunk.value), params: [] };
      }
      if (chunk === undefined) {
        return { sql: "", params: [] };
      }
      if (Array.isArray(chunk)) {
        const result = [new StringChunk("(")];
        for (const [i, p] of chunk.entries()) {
          result.push(p);
          if (i < chunk.length - 1) {
            result.push(new StringChunk(", "));
          }
        }
        result.push(new StringChunk(")"));
        return this.buildQueryFromSourceParams(result, config);
      }
      if (is(chunk, SQL)) {
        return this.buildQueryFromSourceParams(chunk.queryChunks, {
          ...config,
          inlineParams: inlineParams || chunk.shouldInlineParams
        });
      }
      if (is(chunk, Table)) {
        const schemaName = chunk[Table.Symbol.Schema];
        const tableName = chunk[Table.Symbol.Name];
        return {
          sql: schemaName === undefined || chunk[IsAlias] ? escapeName(tableName) : escapeName(schemaName) + "." + escapeName(tableName),
          params: []
        };
      }
      if (is(chunk, Column)) {
        const columnName = casing.getColumnCasing(chunk);
        if (_config.invokeSource === "indexes") {
          return { sql: escapeName(columnName), params: [] };
        }
        const schemaName = chunk.table[Table.Symbol.Schema];
        return {
          sql: chunk.table[IsAlias] || schemaName === undefined ? escapeName(chunk.table[Table.Symbol.Name]) + "." + escapeName(columnName) : escapeName(schemaName) + "." + escapeName(chunk.table[Table.Symbol.Name]) + "." + escapeName(columnName),
          params: []
        };
      }
      if (is(chunk, View)) {
        const schemaName = chunk[ViewBaseConfig].schema;
        const viewName = chunk[ViewBaseConfig].name;
        return {
          sql: schemaName === undefined || chunk[ViewBaseConfig].isAlias ? escapeName(viewName) : escapeName(schemaName) + "." + escapeName(viewName),
          params: []
        };
      }
      if (is(chunk, Param)) {
        if (is(chunk.value, Placeholder)) {
          return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
        }
        const mappedValue = chunk.value === null ? null : chunk.encoder.mapToDriverValue(chunk.value);
        if (is(mappedValue, SQL)) {
          return this.buildQueryFromSourceParams([mappedValue], config);
        }
        if (inlineParams) {
          return { sql: this.mapInlineParam(mappedValue, config), params: [] };
        }
        let typings = ["none"];
        if (prepareTyping) {
          typings = [prepareTyping(chunk.encoder)];
        }
        return { sql: escapeParam(paramStartIndex.value++, mappedValue), params: [mappedValue], typings };
      }
      if (is(chunk, Placeholder)) {
        return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
      }
      if (is(chunk, SQL.Aliased) && chunk.fieldAlias !== undefined) {
        return { sql: escapeName(chunk.fieldAlias), params: [] };
      }
      if (is(chunk, Subquery)) {
        if (chunk._.isWith) {
          return { sql: escapeName(chunk._.alias), params: [] };
        }
        return this.buildQueryFromSourceParams([
          new StringChunk("("),
          chunk._.sql,
          new StringChunk(") "),
          new Name(chunk._.alias)
        ], config);
      }
      if (isPgEnum(chunk)) {
        if (chunk.schema) {
          return { sql: escapeName(chunk.schema) + "." + escapeName(chunk.enumName), params: [] };
        }
        return { sql: escapeName(chunk.enumName), params: [] };
      }
      if (isSQLWrapper(chunk)) {
        if (chunk.shouldOmitSQLParens?.()) {
          return this.buildQueryFromSourceParams([chunk.getSQL()], config);
        }
        return this.buildQueryFromSourceParams([
          new StringChunk("("),
          chunk.getSQL(),
          new StringChunk(")")
        ], config);
      }
      if (inlineParams) {
        return { sql: this.mapInlineParam(chunk, config), params: [] };
      }
      return { sql: escapeParam(paramStartIndex.value++, chunk), params: [chunk], typings: ["none"] };
    }));
  }
  mapInlineParam(chunk, { escapeString }) {
    if (chunk === null) {
      return "null";
    }
    if (typeof chunk === "number" || typeof chunk === "boolean") {
      return chunk.toString();
    }
    if (typeof chunk === "string") {
      return escapeString(chunk);
    }
    if (typeof chunk === "object") {
      const mappedValueAsString = chunk.toString();
      if (mappedValueAsString === "[object Object]") {
        return escapeString(JSON.stringify(chunk));
      }
      return escapeString(mappedValueAsString);
    }
    throw new Error("Unexpected param value: " + chunk);
  }
  getSQL() {
    return this;
  }
  as(alias) {
    if (alias === undefined) {
      return this;
    }
    return new SQL.Aliased(this, alias);
  }
  mapWith(decoder) {
    this.decoder = typeof decoder === "function" ? { mapFromDriverValue: decoder } : decoder;
    return this;
  }
  inlineParams() {
    this.shouldInlineParams = true;
    return this;
  }
  if(condition) {
    return condition ? this : undefined;
  }
}

class Name {
  constructor(value) {
    this.value = value;
  }
  static [entityKind] = "Name";
  brand;
  getSQL() {
    return new SQL([this]);
  }
}
function isDriverValueEncoder(value) {
  return typeof value === "object" && value !== null && "mapToDriverValue" in value && typeof value.mapToDriverValue === "function";
}
var noopDecoder = {
  mapFromDriverValue: (value) => value
};
var noopEncoder = {
  mapToDriverValue: (value) => value
};
var noopMapper = {
  ...noopDecoder,
  ...noopEncoder
};

class Param {
  constructor(value, encoder = noopEncoder) {
    this.value = value;
    this.encoder = encoder;
  }
  static [entityKind] = "Param";
  brand;
  getSQL() {
    return new SQL([this]);
  }
}
function sql(strings, ...params) {
  const queryChunks = [];
  if (params.length > 0 || strings.length > 0 && strings[0] !== "") {
    queryChunks.push(new StringChunk(strings[0]));
  }
  for (const [paramIndex, param2] of params.entries()) {
    queryChunks.push(param2, new StringChunk(strings[paramIndex + 1]));
  }
  return new SQL(queryChunks);
}
((sql2) => {
  function empty() {
    return new SQL([]);
  }
  sql2.empty = empty;
  function fromList(list) {
    return new SQL(list);
  }
  sql2.fromList = fromList;
  function raw(str) {
    return new SQL([new StringChunk(str)]);
  }
  sql2.raw = raw;
  function join(chunks, separator) {
    const result = [];
    for (const [i, chunk] of chunks.entries()) {
      if (i > 0 && separator !== undefined) {
        result.push(separator);
      }
      result.push(chunk);
    }
    return new SQL(result);
  }
  sql2.join = join;
  function identifier(value) {
    return new Name(value);
  }
  sql2.identifier = identifier;
  function placeholder2(name2) {
    return new Placeholder(name2);
  }
  sql2.placeholder = placeholder2;
  function param2(value, encoder) {
    return new Param(value, encoder);
  }
  sql2.param = param2;
})(sql || (sql = {}));
((SQL2) => {

  class Aliased {
    constructor(sql2, fieldAlias) {
      this.sql = sql2;
      this.fieldAlias = fieldAlias;
    }
    static [entityKind] = "SQL.Aliased";
    isSelectionField = false;
    getSQL() {
      return this.sql;
    }
    clone() {
      return new Aliased(this.sql, this.fieldAlias);
    }
  }
  SQL2.Aliased = Aliased;
})(SQL || (SQL = {}));

class Placeholder {
  constructor(name2) {
    this.name = name2;
  }
  static [entityKind] = "Placeholder";
  getSQL() {
    return new SQL([this]);
  }
}
var IsDrizzleView = Symbol.for("drizzle:IsDrizzleView");

class View {
  static [entityKind] = "View";
  [ViewBaseConfig];
  [IsDrizzleView] = true;
  constructor({ name: name2, schema, selectedFields, query }) {
    this[ViewBaseConfig] = {
      name: name2,
      originalName: name2,
      schema,
      selectedFields,
      query,
      isExisting: !query,
      isAlias: false
    };
  }
  getSQL() {
    return new SQL([this]);
  }
}
Column.prototype.getSQL = function() {
  return new SQL([this]);
};
Table.prototype.getSQL = function() {
  return new SQL([this]);
};
Subquery.prototype.getSQL = function() {
  return new SQL([this]);
};

// node_modules/drizzle-orm/utils.js
function getColumnNameAndConfig(a, b) {
  return {
    name: typeof a === "string" && a.length > 0 ? a : "",
    config: typeof a === "object" ? a : b
  };
}
var textDecoder = typeof TextDecoder === "undefined" ? null : new TextDecoder;

// node_modules/drizzle-orm/sql/expressions/conditions.js
function bindIfParam(value, column) {
  if (isDriverValueEncoder(column) && !isSQLWrapper(value) && !is(value, Param) && !is(value, Placeholder) && !is(value, Column) && !is(value, Table) && !is(value, View)) {
    return new Param(value, column);
  }
  return value;
}
var eq = (left, right) => {
  return sql`${left} = ${bindIfParam(right, left)}`;
};
var ne = (left, right) => {
  return sql`${left} <> ${bindIfParam(right, left)}`;
};
function and(...unfilteredConditions) {
  const conditions = unfilteredConditions.filter((c) => c !== undefined);
  if (conditions.length === 0) {
    return;
  }
  if (conditions.length === 1) {
    return new SQL(conditions);
  }
  return new SQL([
    new StringChunk("("),
    sql.join(conditions, new StringChunk(" and ")),
    new StringChunk(")")
  ]);
}
function or(...unfilteredConditions) {
  const conditions = unfilteredConditions.filter((c) => c !== undefined);
  if (conditions.length === 0) {
    return;
  }
  if (conditions.length === 1) {
    return new SQL(conditions);
  }
  return new SQL([
    new StringChunk("("),
    sql.join(conditions, new StringChunk(" or ")),
    new StringChunk(")")
  ]);
}
var gt = (left, right) => {
  return sql`${left} > ${bindIfParam(right, left)}`;
};
var gte = (left, right) => {
  return sql`${left} >= ${bindIfParam(right, left)}`;
};
function inArray(column, values) {
  if (Array.isArray(values)) {
    if (values.length === 0) {
      return sql`false`;
    }
    return sql`${column} in ${values.map((v) => bindIfParam(v, column))}`;
  }
  return sql`${column} in ${bindIfParam(values, column)}`;
}

// node_modules/drizzle-orm/sql/expressions/select.js
function asc(column) {
  return sql`${column} asc`;
}
function desc(column) {
  return sql`${column} desc`;
}

// shims/space-privileged.mjs
var privilegedContracts = {
  transcribeAudio: { __privilegedName: "transcribeAudio" },
  synthesizeSpeech: { __privilegedName: "synthesizeSpeech" }
};

// node_modules/drizzle-orm/sqlite-core/foreign-keys.js
class ForeignKeyBuilder {
  static [entityKind] = "SQLiteForeignKeyBuilder";
  reference;
  _onUpdate;
  _onDelete;
  constructor(config, actions) {
    this.reference = () => {
      const { name, columns, foreignColumns } = config();
      return { name, columns, foreignTable: foreignColumns[0].table, foreignColumns };
    };
    if (actions) {
      this._onUpdate = actions.onUpdate;
      this._onDelete = actions.onDelete;
    }
  }
  onUpdate(action) {
    this._onUpdate = action;
    return this;
  }
  onDelete(action) {
    this._onDelete = action;
    return this;
  }
  build(table) {
    return new ForeignKey(table, this);
  }
}

class ForeignKey {
  constructor(table, builder) {
    this.table = table;
    this.reference = builder.reference;
    this.onUpdate = builder._onUpdate;
    this.onDelete = builder._onDelete;
  }
  static [entityKind] = "SQLiteForeignKey";
  reference;
  onUpdate;
  onDelete;
  getName() {
    const { name, columns, foreignColumns } = this.reference();
    const columnNames = columns.map((column) => column.name);
    const foreignColumnNames = foreignColumns.map((column) => column.name);
    const chunks = [
      this.table[TableName],
      ...columnNames,
      foreignColumns[0].table[TableName],
      ...foreignColumnNames
    ];
    return name ?? `${chunks.join("_")}_fk`;
  }
}

// node_modules/drizzle-orm/sqlite-core/unique-constraint.js
function uniqueKeyName(table, columns) {
  return `${table[TableName]}_${columns.join("_")}_unique`;
}

// node_modules/drizzle-orm/sqlite-core/columns/common.js
class SQLiteColumnBuilder extends ColumnBuilder {
  static [entityKind] = "SQLiteColumnBuilder";
  foreignKeyConfigs = [];
  references(ref, actions = {}) {
    this.foreignKeyConfigs.push({ ref, actions });
    return this;
  }
  unique(name) {
    this.config.isUnique = true;
    this.config.uniqueName = name;
    return this;
  }
  generatedAlwaysAs(as, config) {
    this.config.generated = {
      as,
      type: "always",
      mode: config?.mode ?? "virtual"
    };
    return this;
  }
  buildForeignKeys(column, table) {
    return this.foreignKeyConfigs.map(({ ref, actions }) => {
      return ((ref2, actions2) => {
        const builder = new ForeignKeyBuilder(() => {
          const foreignColumn = ref2();
          return { columns: [column], foreignColumns: [foreignColumn] };
        });
        if (actions2.onUpdate) {
          builder.onUpdate(actions2.onUpdate);
        }
        if (actions2.onDelete) {
          builder.onDelete(actions2.onDelete);
        }
        return builder.build(table);
      })(ref, actions);
    });
  }
}

class SQLiteColumn extends Column {
  constructor(table, config) {
    if (!config.uniqueName) {
      config.uniqueName = uniqueKeyName(table, [config.name]);
    }
    super(table, config);
    this.table = table;
  }
  static [entityKind] = "SQLiteColumn";
}

// node_modules/drizzle-orm/sqlite-core/columns/blob.js
class SQLiteBigIntBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBigIntBuilder";
  constructor(name) {
    super(name, "bigint", "SQLiteBigInt");
  }
  build(table) {
    return new SQLiteBigInt(table, this.config);
  }
}

class SQLiteBigInt extends SQLiteColumn {
  static [entityKind] = "SQLiteBigInt";
  getSQLType() {
    return "blob";
  }
  mapFromDriverValue(value) {
    if (typeof Buffer !== "undefined" && Buffer.from) {
      const buf = Buffer.isBuffer(value) ? value : value instanceof ArrayBuffer ? Buffer.from(value) : value.buffer ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.from(value);
      return BigInt(buf.toString("utf8"));
    }
    return BigInt(textDecoder.decode(value));
  }
  mapToDriverValue(value) {
    return Buffer.from(value.toString());
  }
}

class SQLiteBlobJsonBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBlobJsonBuilder";
  constructor(name) {
    super(name, "json", "SQLiteBlobJson");
  }
  build(table) {
    return new SQLiteBlobJson(table, this.config);
  }
}

class SQLiteBlobJson extends SQLiteColumn {
  static [entityKind] = "SQLiteBlobJson";
  getSQLType() {
    return "blob";
  }
  mapFromDriverValue(value) {
    if (typeof Buffer !== "undefined" && Buffer.from) {
      const buf = Buffer.isBuffer(value) ? value : value instanceof ArrayBuffer ? Buffer.from(value) : value.buffer ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.from(value);
      return JSON.parse(buf.toString("utf8"));
    }
    return JSON.parse(textDecoder.decode(value));
  }
  mapToDriverValue(value) {
    return Buffer.from(JSON.stringify(value));
  }
}

class SQLiteBlobBufferBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBlobBufferBuilder";
  constructor(name) {
    super(name, "buffer", "SQLiteBlobBuffer");
  }
  build(table) {
    return new SQLiteBlobBuffer(table, this.config);
  }
}

class SQLiteBlobBuffer extends SQLiteColumn {
  static [entityKind] = "SQLiteBlobBuffer";
  mapFromDriverValue(value) {
    if (Buffer.isBuffer(value)) {
      return value;
    }
    return Buffer.from(value);
  }
  getSQLType() {
    return "blob";
  }
}
function blob(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config?.mode === "json") {
    return new SQLiteBlobJsonBuilder(name);
  }
  if (config?.mode === "bigint") {
    return new SQLiteBigIntBuilder(name);
  }
  return new SQLiteBlobBufferBuilder(name);
}

// node_modules/drizzle-orm/sqlite-core/columns/custom.js
class SQLiteCustomColumnBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteCustomColumnBuilder";
  constructor(name, fieldConfig, customTypeParams) {
    super(name, "custom", "SQLiteCustomColumn");
    this.config.fieldConfig = fieldConfig;
    this.config.customTypeParams = customTypeParams;
  }
  build(table) {
    return new SQLiteCustomColumn(table, this.config);
  }
}

class SQLiteCustomColumn extends SQLiteColumn {
  static [entityKind] = "SQLiteCustomColumn";
  sqlName;
  mapTo;
  mapFrom;
  constructor(table, config) {
    super(table, config);
    this.sqlName = config.customTypeParams.dataType(config.fieldConfig);
    this.mapTo = config.customTypeParams.toDriver;
    this.mapFrom = config.customTypeParams.fromDriver;
  }
  getSQLType() {
    return this.sqlName;
  }
  mapFromDriverValue(value) {
    return typeof this.mapFrom === "function" ? this.mapFrom(value) : value;
  }
  mapToDriverValue(value) {
    return typeof this.mapTo === "function" ? this.mapTo(value) : value;
  }
}
function customType(customTypeParams) {
  return (a, b) => {
    const { name, config } = getColumnNameAndConfig(a, b);
    return new SQLiteCustomColumnBuilder(name, config, customTypeParams);
  };
}

// node_modules/drizzle-orm/sqlite-core/columns/integer.js
class SQLiteBaseIntegerBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteBaseIntegerBuilder";
  constructor(name, dataType, columnType) {
    super(name, dataType, columnType);
    this.config.autoIncrement = false;
  }
  primaryKey(config) {
    if (config?.autoIncrement) {
      this.config.autoIncrement = true;
    }
    this.config.hasDefault = true;
    return super.primaryKey();
  }
}

class SQLiteBaseInteger extends SQLiteColumn {
  static [entityKind] = "SQLiteBaseInteger";
  autoIncrement = this.config.autoIncrement;
  getSQLType() {
    return "integer";
  }
}

class SQLiteIntegerBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteIntegerBuilder";
  constructor(name) {
    super(name, "number", "SQLiteInteger");
  }
  build(table) {
    return new SQLiteInteger(table, this.config);
  }
}

class SQLiteInteger extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteInteger";
}

class SQLiteTimestampBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteTimestampBuilder";
  constructor(name, mode) {
    super(name, "date", "SQLiteTimestamp");
    this.config.mode = mode;
  }
  defaultNow() {
    return this.default(sql`(cast((julianday('now') - 2440587.5)*86400000 as integer))`);
  }
  build(table) {
    return new SQLiteTimestamp(table, this.config);
  }
}

class SQLiteTimestamp extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteTimestamp";
  mode = this.config.mode;
  mapFromDriverValue(value) {
    if (this.config.mode === "timestamp") {
      return new Date(value * 1000);
    }
    return new Date(value);
  }
  mapToDriverValue(value) {
    const unix = value.getTime();
    if (this.config.mode === "timestamp") {
      return Math.floor(unix / 1000);
    }
    return unix;
  }
}

class SQLiteBooleanBuilder extends SQLiteBaseIntegerBuilder {
  static [entityKind] = "SQLiteBooleanBuilder";
  constructor(name, mode) {
    super(name, "boolean", "SQLiteBoolean");
    this.config.mode = mode;
  }
  build(table) {
    return new SQLiteBoolean(table, this.config);
  }
}

class SQLiteBoolean extends SQLiteBaseInteger {
  static [entityKind] = "SQLiteBoolean";
  mode = this.config.mode;
  mapFromDriverValue(value) {
    return Number(value) === 1;
  }
  mapToDriverValue(value) {
    return value ? 1 : 0;
  }
}
function integer2(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config?.mode === "timestamp" || config?.mode === "timestamp_ms") {
    return new SQLiteTimestampBuilder(name, config.mode);
  }
  if (config?.mode === "boolean") {
    return new SQLiteBooleanBuilder(name, config.mode);
  }
  return new SQLiteIntegerBuilder(name);
}

// node_modules/drizzle-orm/sqlite-core/columns/numeric.js
class SQLiteNumericBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericBuilder";
  constructor(name) {
    super(name, "string", "SQLiteNumeric");
  }
  build(table) {
    return new SQLiteNumeric(table, this.config);
  }
}

class SQLiteNumeric extends SQLiteColumn {
  static [entityKind] = "SQLiteNumeric";
  mapFromDriverValue(value) {
    if (typeof value === "string")
      return value;
    return String(value);
  }
  getSQLType() {
    return "numeric";
  }
}

class SQLiteNumericNumberBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericNumberBuilder";
  constructor(name) {
    super(name, "number", "SQLiteNumericNumber");
  }
  build(table) {
    return new SQLiteNumericNumber(table, this.config);
  }
}

class SQLiteNumericNumber extends SQLiteColumn {
  static [entityKind] = "SQLiteNumericNumber";
  mapFromDriverValue(value) {
    if (typeof value === "number")
      return value;
    return Number(value);
  }
  mapToDriverValue = String;
  getSQLType() {
    return "numeric";
  }
}

class SQLiteNumericBigIntBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteNumericBigIntBuilder";
  constructor(name) {
    super(name, "bigint", "SQLiteNumericBigInt");
  }
  build(table) {
    return new SQLiteNumericBigInt(table, this.config);
  }
}

class SQLiteNumericBigInt extends SQLiteColumn {
  static [entityKind] = "SQLiteNumericBigInt";
  mapFromDriverValue = BigInt;
  mapToDriverValue = String;
  getSQLType() {
    return "numeric";
  }
}
function numeric(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  const mode = config?.mode;
  return mode === "number" ? new SQLiteNumericNumberBuilder(name) : mode === "bigint" ? new SQLiteNumericBigIntBuilder(name) : new SQLiteNumericBuilder(name);
}

// node_modules/drizzle-orm/sqlite-core/columns/real.js
class SQLiteRealBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteRealBuilder";
  constructor(name) {
    super(name, "number", "SQLiteReal");
  }
  build(table) {
    return new SQLiteReal(table, this.config);
  }
}

class SQLiteReal extends SQLiteColumn {
  static [entityKind] = "SQLiteReal";
  getSQLType() {
    return "real";
  }
}
function real(name) {
  return new SQLiteRealBuilder(name ?? "");
}

// node_modules/drizzle-orm/sqlite-core/columns/text.js
class SQLiteTextBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteTextBuilder";
  constructor(name, config) {
    super(name, "string", "SQLiteText");
    this.config.enumValues = config.enum;
    this.config.length = config.length;
  }
  build(table) {
    return new SQLiteText(table, this.config);
  }
}

class SQLiteText extends SQLiteColumn {
  static [entityKind] = "SQLiteText";
  enumValues = this.config.enumValues;
  length = this.config.length;
  constructor(table, config) {
    super(table, config);
  }
  getSQLType() {
    return `text${this.config.length ? `(${this.config.length})` : ""}`;
  }
}

class SQLiteTextJsonBuilder extends SQLiteColumnBuilder {
  static [entityKind] = "SQLiteTextJsonBuilder";
  constructor(name) {
    super(name, "json", "SQLiteTextJson");
  }
  build(table) {
    return new SQLiteTextJson(table, this.config);
  }
}

class SQLiteTextJson extends SQLiteColumn {
  static [entityKind] = "SQLiteTextJson";
  getSQLType() {
    return "text";
  }
  mapFromDriverValue(value) {
    return JSON.parse(value);
  }
  mapToDriverValue(value) {
    return JSON.stringify(value);
  }
}
function text(a, b = {}) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config.mode === "json") {
    return new SQLiteTextJsonBuilder(name);
  }
  return new SQLiteTextBuilder(name, config);
}

// node_modules/drizzle-orm/sqlite-core/columns/all.js
function getSQLiteColumnBuilders() {
  return {
    blob,
    customType,
    integer: integer2,
    numeric,
    real,
    text
  };
}

// node_modules/drizzle-orm/sqlite-core/table.js
var InlineForeignKeys = Symbol.for("drizzle:SQLiteInlineForeignKeys");

class SQLiteTable extends Table {
  static [entityKind] = "SQLiteTable";
  static Symbol = Object.assign({}, Table.Symbol, {
    InlineForeignKeys
  });
  [Table.Symbol.Columns];
  [InlineForeignKeys] = [];
  [Table.Symbol.ExtraConfigBuilder] = undefined;
}
function sqliteTableBase(name, columns, extraConfig, schema, baseName = name) {
  const rawTable = new SQLiteTable(name, schema, baseName);
  const parsedColumns = typeof columns === "function" ? columns(getSQLiteColumnBuilders()) : columns;
  const builtColumns = Object.fromEntries(Object.entries(parsedColumns).map(([name2, colBuilderBase]) => {
    const colBuilder = colBuilderBase;
    colBuilder.setName(name2);
    const column = colBuilder.build(rawTable);
    rawTable[InlineForeignKeys].push(...colBuilder.buildForeignKeys(column, rawTable));
    return [name2, column];
  }));
  const table = Object.assign(rawTable, builtColumns);
  table[Table.Symbol.Columns] = builtColumns;
  table[Table.Symbol.ExtraConfigColumns] = builtColumns;
  if (extraConfig) {
    table[SQLiteTable.Symbol.ExtraConfigBuilder] = extraConfig;
  }
  return table;
}
var sqliteTable = (name, columns, extraConfig) => {
  return sqliteTableBase(name, columns, extraConfig);
};

// node_modules/drizzle-orm/sqlite-core/indexes.js
class IndexBuilderOn {
  constructor(name, unique) {
    this.name = name;
    this.unique = unique;
  }
  static [entityKind] = "SQLiteIndexBuilderOn";
  on(...columns) {
    return new IndexBuilder(this.name, columns, this.unique);
  }
}

class IndexBuilder {
  static [entityKind] = "SQLiteIndexBuilder";
  config;
  constructor(name, columns, unique) {
    this.config = {
      name,
      columns,
      unique,
      where: undefined
    };
  }
  where(condition) {
    this.config.where = condition;
    return this;
  }
  build(table) {
    return new Index(this.config, table);
  }
}

class Index {
  static [entityKind] = "SQLiteIndex";
  config;
  constructor(config, table) {
    this.config = { ...config, table };
  }
}
function index(name) {
  return new IndexBuilderOn(name, false);
}
function uniqueIndex(name) {
  return new IndexBuilderOn(name, true);
}

// src-original/schema.ts
var players = sqliteTable("players", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  region: text("region").notNull().default(""),
  isComedian: integer2("is_comedian").notNull().default(0),
  comedianVerified: integer2("comedian_verified").notNull().default(0),
  totalPoints: integer2("total_points").notNull().default(0),
  wins: integer2("wins").notNull().default(0),
  losses: integer2("losses").notNull().default(0),
  draws: integer2("draws").notNull().default(0),
  streak: integer2("streak").notNull().default(0),
  bestStreak: integer2("best_streak").notNull().default(0),
  matchesPlayed: integer2("matches_played").notNull().default(0),
  votesReceived: integer2("votes_received").notNull().default(0),
  secretHash: text("secret_hash").notNull().default(""),
  createdAt: integer2("created_at").notNull().default(0),
  lastSeenAt: integer2("last_seen_at").notNull().default(0)
}, (t) => [
  index("players_ranking_idx").on(t.matchesPlayed, t.wins, t.totalPoints),
  index("players_region_idx").on(t.region, t.matchesPlayed)
]);
var queueEntries = sqliteTable("queue_entries", {
  playerId: text("player_id").primaryKey(),
  name: text("name").notNull(),
  region: text("region").notNull().default(""),
  joinedAt: integer2("joined_at").notNull(),
  lastSeenAt: integer2("last_seen_at").notNull().default(0)
}, (t) => [
  index("queue_entries_fresh_idx").on(t.lastSeenAt, t.joinedAt),
  index("queue_entries_joined_idx").on(t.joinedAt)
]);
var matches = sqliteTable("matches", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  code: text("code"),
  mode: text("mode", { enum: ["random", "private", "cpu", "aivsai"] }).notNull(),
  hostId: text("host_id"),
  playerA: text("player_a"),
  playerB: text("player_b"),
  nameA: text("name_a"),
  nameB: text("name_b"),
  regionA: text("region_a"),
  regionB: text("region_b"),
  phase: text("phase", {
    enum: ["waiting", "answering", "voting", "judging", "round_result", "finished", "cancelled"]
  }).notNull().default("waiting"),
  round: integer2("round").notNull().default(1),
  scoreA: integer2("score_a").notNull().default(0),
  scoreB: integer2("score_b").notNull().default(0),
  prompt: text("prompt").notNull().default(""),
  promptImage: text("prompt_image"),
  answerA: text("answer_a"),
  answerB: text("answer_b"),
  audioKeyA: text("audio_key_a"),
  audioKeyB: text("audio_key_b"),
  audioDurAMs: integer2("audio_dur_a_ms").notNull().default(0),
  audioDurBMs: integer2("audio_dur_b_ms").notNull().default(0),
  deadlineMs: integer2("deadline_ms").notNull().default(0),
  holdAUntil: integer2("hold_a_until").notNull().default(0),
  holdBUntil: integer2("hold_b_until").notNull().default(0),
  cpuAnswer: text("cpu_answer"),
  cpuAudioKey: text("cpu_audio_key"),
  cpuAudioDurMs: integer2("cpu_audio_dur_ms").notNull().default(0),
  cpuAnswerA: text("cpu_answer_a"),
  cpuAudioKeyA: text("cpu_audio_key_a"),
  cpuAudioDurAMs: integer2("cpu_audio_dur_a_ms").notNull().default(0),
  cpuGeneratingAt: integer2("cpu_generating_at").notNull().default(0),
  winnerId: text("winner_id"),
  usedPrompts: text("used_prompts").notNull().default("[]"),
  lastVotesA: integer2("last_votes_a").notNull().default(0),
  lastJudgeA: integer2("last_judge_a").notNull().default(0),
  lastJudgeB: integer2("last_judge_b").notNull().default(0),
  lastVotesB: integer2("last_votes_b").notNull().default(0),
  lastPointsA: integer2("last_points_a").notNull().default(0),
  lastPointsB: integer2("last_points_b").notNull().default(0),
  lastJudgeComment: text("last_judge_comment").notNull().default(""),
  statsApplied: integer2("stats_applied").notNull().default(0),
  createdAt: integer2("created_at").notNull().default(0),
  updatedAt: integer2("updated_at").notNull().default(0)
}, (t) => [
  index("matches_live_idx").on(t.mode, t.phase, t.updatedAt),
  index("matches_player_a_idx").on(t.playerA, t.phase, t.updatedAt),
  index("matches_player_b_idx").on(t.playerB, t.phase, t.updatedAt),
  index("matches_host_idx").on(t.hostId, t.phase, t.updatedAt),
  index("matches_code_idx").on(t.code, t.phase)
]);
var votes = sqliteTable("votes", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  matchId: integer2("match_id").notNull(),
  round: integer2("round").notNull(),
  voterId: text("voter_id").notNull(),
  kind: text("kind", { enum: ["judge", "audience"] }).notNull().default("audience"),
  choice: text("choice", { enum: ["a", "b"] }).notNull(),
  createdAt: integer2("created_at").notNull().default(0)
}, (t) => [
  uniqueIndex("votes_unique").on(t.matchId, t.round, t.voterId),
  index("votes_match_round_kind_idx").on(t.matchId, t.round, t.kind)
]);
var comments = sqliteTable("comments", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  matchId: integer2("match_id").notNull(),
  authorId: text("author_id").notNull(),
  authorName: text("author_name").notNull(),
  authorRegion: text("author_region").notNull().default(""),
  authorIsComedian: integer2("author_is_comedian").notNull().default(0),
  authorComedianVerified: integer2("author_comedian_verified").notNull().default(0),
  text: text("text").notNull(),
  deleted: integer2("deleted").notNull().default(0),
  createdAt: integer2("created_at").notNull().default(0)
}, (t) => [index("comments_match_id_idx").on(t.matchId, t.id)]);
var rounds = sqliteTable("rounds", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  matchId: integer2("match_id").notNull(),
  round: integer2("round").notNull(),
  prompt: text("prompt").notNull(),
  promptImage: text("prompt_image"),
  answerA: text("answer_a").notNull(),
  answerB: text("answer_b").notNull(),
  audioKeyA: text("audio_key_a"),
  audioKeyB: text("audio_key_b"),
  votesA: integer2("votes_a").notNull().default(0),
  votesB: integer2("votes_b").notNull().default(0),
  judgeVotesA: integer2("judge_votes_a").notNull().default(0),
  judgeVotesB: integer2("judge_votes_b").notNull().default(0),
  pointsA: integer2("points_a").notNull().default(0),
  pointsB: integer2("points_b").notNull().default(0),
  judgeComment: text("judge_comment").notNull().default(""),
  createdAt: integer2("created_at").notNull().default(0)
}, (t) => [
  index("rounds_match_round_idx").on(t.matchId, t.round),
  index("rounds_created_idx").on(t.createdAt)
]);
var judges = sqliteTable("judges", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  matchId: integer2("match_id").notNull(),
  judgeId: text("judge_id").notNull(),
  name: text("name").notNull(),
  region: text("region").notNull().default(""),
  isComedian: integer2("is_comedian").notNull().default(0),
  comedianVerified: integer2("comedian_verified").notNull().default(0),
  seat: integer2("seat").notNull(),
  createdAt: integer2("created_at").notNull().default(0)
}, (t) => [
  uniqueIndex("judges_unique").on(t.matchId, t.judgeId),
  index("judges_match_seat_idx").on(t.matchId, t.seat)
]);
var reports = sqliteTable("reports", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  reporterId: text("reporter_id").notNull(),
  targetId: text("target_id").notNull(),
  matchId: integer2("match_id"),
  reason: text("reason").notNull(),
  detail: text("detail").notNull().default(""),
  createdAt: integer2("created_at").notNull().default(0)
});
var blocks = sqliteTable("blocks", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  blockerId: text("blocker_id").notNull(),
  blockedId: text("blocked_id").notNull(),
  createdAt: integer2("created_at").notNull().default(0)
}, (t) => [
  uniqueIndex("blocks_unique").on(t.blockerId, t.blockedId),
  index("blocks_blocked_idx").on(t.blockedId, t.blockerId)
]);
var matchMutes = sqliteTable("match_mutes", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  matchId: integer2("match_id").notNull(),
  playerId: text("player_id").notNull(),
  createdAt: integer2("created_at").notNull().default(0)
}, (t) => [uniqueIndex("match_mutes_unique").on(t.matchId, t.playerId)]);
var serverSecrets = sqliteTable("server_secrets", {
  key: text("key").primaryKey(),
  value: text("value").notNull()
});
var warehouseAnswers = sqliteTable("warehouse_answers", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  promptId: text("prompt_id").notNull(),
  authorId: text("author_id").notNull(),
  authorName: text("author_name").notNull(),
  authorRegion: text("author_region").notNull().default(""),
  text: text("text").notNull().default(""),
  audioKey: text("audio_key"),
  audioDurMs: integer2("audio_dur_ms").notNull().default(0),
  likesCount: integer2("likes_count").notNull().default(0),
  deleted: integer2("deleted").notNull().default(0),
  createdAt: integer2("created_at").notNull().default(0)
}, (t) => [
  index("warehouse_answers_prompt_idx").on(t.promptId, t.deleted, t.likesCount),
  index("warehouse_answers_author_idx").on(t.authorId, t.createdAt)
]);
var warehouseLikes = sqliteTable("warehouse_likes", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  answerId: integer2("answer_id").notNull(),
  playerId: text("player_id").notNull(),
  createdAt: integer2("created_at").notNull().default(0)
}, (t) => [uniqueIndex("warehouse_likes_unique").on(t.answerId, t.playerId)]);
var warehouseReports = sqliteTable("warehouse_reports", {
  id: integer2("id").primaryKey({ autoIncrement: true }),
  answerId: integer2("answer_id").notNull(),
  playerId: text("player_id").notNull(),
  createdAt: integer2("created_at").notNull().default(0)
}, (t) => [uniqueIndex("warehouse_reports_unique").on(t.answerId, t.playerId)]);

// src-original/actions.ts
var ANSWER_MS = 60000;
var PROMPT_READ_MS = 9000;
var SUBMIT_GRACE_MS = 8000;
var HOLD_MAX_AFTER_DEADLINE_MS = 60000;
var TIMEOUT_ANSWER = "（時間切れ…）";
var TRANSCRIPT_REQUIRED_ERROR = "文字起こしできませんでした。もう一度録音／聞き直して提出";
var VOTE_BASE_MS = 6000;
var VOTE_MIN_MS = 14000;
var VOTE_MAX_MS = 75000;
var RESULT_MS = 1e4;
var TARGET_SCORE = 5;
var QUEUE_AI_TIMEOUT_MS = 30000;
var MAX_ROUNDS = 7;
var JUDGE_SEATS = 5;
var MIN_JUDGES = 3;
var CPU_ID = "cpu-boketaro";
var CPU_NAME = "AI芸人ボケ太郎";
var CPU_REGION = "クラウド";
var CPU2_ID = "cpu-tsukkomi";
var CPU2_NAME = "AI芸人ツッコミ次郎";
var PROMPTS = [
  { id: "photo-umbrella", kind: "photo", text: "写真で一言：強風で傘が裏返ったこの人、なんて言ってる？", image: "umbrella", imageDesc: "雨の街で、強風に傘を裏返されて困った顔で傘を押さえている男性の写真" },
  { id: "photo-shopping-bags", kind: "photo", text: "写真で一言：買い物袋で顔が見えないこの人、家に着いて最初の一言は？", image: "shopping-bags", imageDesc: "ショッピングモールで、顔が隠れるほど大量の買い物袋と箱を抱えている人の写真" },
  { id: "photo-empty-fridge", kind: "photo", text: "写真で一言：空っぽの冷蔵庫を見たこの人、なんて言ってる？", image: "empty-fridge", imageDesc: "何も入っていない冷蔵庫を開けて、頭を抱えてがっかりしている女性の写真" },
  { id: "photo-lights", kind: "photo", text: "写真で一言：電飾に絡まったこの人、助けを呼ぶ一言は？", image: "lights", imageDesc: "クリスマスの電飾コードに全身が絡まって、驚いた顔をしている男性の写真" },
  { id: "photo-cat-office", kind: "photo", text: "写真で一言：会議に出てる猫部長、なんて言ってる？", image: "cat-office", imageDesc: "猫がオフィスの椅子に座り、机の上のパソコンとマグカップの前にいる写真" },
  { id: "photo-dog-sunglasses", kind: "photo", text: "写真で一言：サングラスでキメてる犬、なんて言ってる？", image: "dog-sunglasses", imageDesc: "青いサングラスをかけた犬が砂浜で空を見上げている写真" },
  { id: "moshi-cat-manager", kind: "moshi", text: "もし猫がコンビニの店長だったら、最初に変えるルールは？" },
  { id: "moshi-traffic-light", kind: "moshi", text: "もし信号機に感情があったら、赤信号のとき何を考えている？" },
  { id: "moshi-fridge-rent", kind: "moshi", text: "もし冷蔵庫が家賃を請求してきたら、その理由は？" },
  { id: "moshi-moon-move", kind: "moshi", text: "もし隣の家に引っ越してきたのが宇宙人だったら、挨拶で何を持っていく？" },
  { id: "moshi-sock", kind: "moshi", text: "もし靴下が片方だけ家出したら、置き手紙には何と書いてある？" },
  { id: "moshi-elevator-love", kind: "moshi", text: "もしエレベーターが喋れたら、満員のときに何と言う？" },
  { id: "moshi-rain-fee", kind: "moshi", text: "もし雨が有料だったら、天気予報はどう変わる？" },
  { id: "moshi-shadow", kind: "moshi", text: "もし目覚まし時計が喋れたら、寝坊した朝に何と言う？" },
  { id: "moshi-goldfish", kind: "moshi", text: "もし金魚がスマホを持ったら、待ち受け画面は？" },
  { id: "moshi-phone-review", kind: "moshi", text: "もしスマホが持ち主を評価するアプリがあったら、通知の内容は？" },
  { id: "moshi-snowman-job", kind: "moshi", text: "もし雪だるまが夏に就職したら、どんな仕事？" },
  { id: "moshi-crow-mayor", kind: "moshi", text: "もしカラスが町内会長になったら、最初の回覧板の内容は？" },
  { id: "moshi-vending-omikuji", kind: "moshi", text: "もし自動販売機におみくじ機能が付いたら、大凶のとき何が出る？" },
  { id: "moshi-cloud-delivery", kind: "moshi", text: "もし宅配便の配達員がサンタだったら、置き配はどうなる？" },
  { id: "moshi-mirror", kind: "moshi", text: "もし鏡が正直すぎたら、朝いちばんに何と言う？" },
  { id: "moshi-train-oversleep", kind: "moshi", text: "もし電車が寝坊したら、駅のアナウンスは？" },
  { id: "moshi-plant-sns", kind: "moshi", text: "もし植物がSNSをしたら、バズる投稿は？" },
  { id: "moshi-sea-onsen", kind: "moshi", text: "もしコンビニの店員が全員忍者だったら、レジはどうなる？" },
  { id: "moshi-dog-judge", kind: "moshi", text: "もし犬が裁判官だったら、判決の決め方は？" },
  { id: "moshi-fuji-move", kind: "moshi", text: "もし電車の運転手が寝坊したら、駅のアナウンスは？" },
  { id: "moshi-robot-dream", kind: "moshi", text: "もしロボットが夢を見たら、どんな夢？" },
  { id: "moshi-ghost-house", kind: "moshi", text: "もし幽霊が引っ越し先を探したら、譲れない条件は？" },
  { id: "moshi-sun-vacation", kind: "moshi", text: "もし先生が宿題を忘れてきたら、言い訳は？" },
  { id: "moshi-library-meeting", kind: "moshi", text: "もし図書館の本たちが夜に会議したら、議題は？" },
  { id: "moshi-ant-olympic", kind: "moshi", text: "もしアリがオリンピックに出たら、得意種目は？" },
  { id: "moshi-lamp-uncle", kind: "moshi", text: "もし魔法のランプから普通のおじさんが出てきたら、願いごとの聞き方は？" },
  { id: "moshi-pirate-train", kind: "moshi", text: "もし海賊船が満員電車だったら、船長の掛け声は？" },
  { id: "moshi-umbrella", kind: "moshi", text: "もし傘が天気予報士になったら、雨の日のコメントは？" },
  { id: "konna-convenience", kind: "konna", text: "こんなコンビニは嫌だ。どんなの？" },
  { id: "konna-principal", kind: "konna", text: "こんな校長先生の話は嫌だ。どんなの？" },
  { id: "konna-vending", kind: "konna", text: "こんな自動販売機は嫌だ。どんなの？" },
  { id: "konna-wedding", kind: "konna", text: "こんな結婚式は嫌だ。どんなの？" },
  { id: "konna-weather", kind: "konna", text: "こんな天気予報は嫌だ。どんなの？" },
  { id: "konna-hospital", kind: "konna", text: "こんな病院は嫌だ。どんなの？" },
  { id: "konna-ramen", kind: "konna", text: "こんなラーメン屋は嫌だ。どんなの？" },
  { id: "konna-interview", kind: "konna", text: "こんな面接は嫌だ。どんなの？" },
  { id: "konna-salon", kind: "konna", text: "こんな美容院は嫌だ。どんなの？" },
  { id: "konna-sportsday", kind: "konna", text: "こんな運動会は嫌だ。どんなの？" },
  { id: "konna-library", kind: "konna", text: "こんな図書館は嫌だ。どんなの？" },
  { id: "konna-elevator", kind: "konna", text: "こんなエレベーターは嫌だ。どんなの？" },
  { id: "konna-sushi", kind: "konna", text: "こんな寿司屋は嫌だ。どんなの？" },
  { id: "konna-onsen", kind: "konna", text: "こんな温泉は嫌だ。どんなの？" },
  { id: "konna-cinema", kind: "konna", text: "こんな映画館は嫌だ。どんなの？" },
  { id: "konna-dentist", kind: "konna", text: "こんな歯医者は嫌だ。どんなの？" },
  { id: "konna-amusement", kind: "konna", text: "こんな遊園地は嫌だ。どんなの？" },
  { id: "konna-bakery", kind: "konna", text: "こんなパン屋は嫌だ。どんなの？" },
  { id: "konna-hotel", kind: "konna", text: "こんなホテルは嫌だ。どんなの？" },
  { id: "konna-aquarium", kind: "konna", text: "こんな水族館は嫌だ。どんなの？" },
  { id: "other-alien", kind: "other", text: "宇宙人が地球に来て最初に驚いたことは？" },
  { id: "other-cat-talk", kind: "other", text: "猫が人間の言葉を話せたら、最初に何と言う？" },
  { id: "other-ninja-job", kind: "other", text: "忍者が現代でアルバイトをするなら、何の仕事が向いている？" },
  { id: "other-fridge-meeting", kind: "other", text: "冷蔵庫の中身が会議をしたら、何を話し合う？" },
  { id: "other-dog-sns", kind: "other", text: "犬がSNSを始めたら、最初の投稿は？" },
  { id: "other-time-travel", kind: "other", text: "タイムマシンで江戸時代に行った現代人が一番困ることは？" },
  { id: "other-karaoke", kind: "other", text: "カラオケで絶対に歌ってはいけない曲のタイトルは？" },
  { id: "other-santa-summer", kind: "other", text: "サンタクロースの夏休みの過ごし方は？" },
  { id: "other-treasure", kind: "other", text: "海賊が宝箱を開けたら、中に入っていた意外なものは？" },
  { id: "other-snowman-letter", kind: "other", text: "雪だるまが夏に送ってきた手紙の内容は？" },
  { id: "other-detective", kind: "other", text: "探偵が事件現場で最初に見つけた、どうでもいい証拠は？" },
  { id: "other-dragon", kind: "other", text: "ドラゴンが消防士になった理由は？" },
  { id: "other-future-lunch", kind: "other", text: "未来の小学校の給食メニューは？" },
  { id: "other-king-gift", kind: "other", text: "王様が国民に配った、ありがた迷惑なものは？" },
  { id: "other-ai-human", kind: "other", text: "AIが人間らしくなろうとして、まず真似したことは？" },
  { id: "konna-train", kind: "konna", text: "こんな満員電車は嫌だ。どんなの？" },
  { id: "konna-boss", kind: "konna", text: "こんな上司は嫌だ。どんなの？" },
  { id: "konna-school-lunch", kind: "konna", text: "こんな給食は嫌だ。どんなの？" },
  { id: "konna-alarm", kind: "konna", text: "こんな目覚まし時計は嫌だ。どんなの？" },
  { id: "konna-group-chat", kind: "konna", text: "こんなグループLINEは嫌だ。どんなの？" },
  { id: "konna-umbrella-stand", kind: "konna", text: "こんな傘立ては嫌だ。どんなの？" },
  { id: "konna-parttime", kind: "konna", text: "こんなバイト先は嫌だ。どんなの？" },
  { id: "konna-remote-meeting", kind: "konna", text: "こんなオンライン会議は嫌だ。どんなの？" },
  { id: "other-oversleep", kind: "other", text: "寝坊した朝、玄関を出る前に言った一言は？" },
  { id: "other-convenience-register", kind: "other", text: "コンビニのレジで店員さんが急に言い出した意外な一言は？" },
  { id: "other-mom-call", kind: "other", text: "お母さんからの着信に出たら、最初の一言は？" },
  { id: "other-train-announce", kind: "other", text: "電車の車内アナウンスで、乗客が全員ざわついた一言は？" },
  { id: "other-fridge-note", kind: "other", text: "冷蔵庫に貼ってあった家族のメモ、なんて書いてあった？" },
  { id: "other-wifi-name", kind: "other", text: "近所のWi-Fiの名前で一番笑ったのは？" },
  { id: "other-suitcase", kind: "other", text: "旅行のスーツケースを開けたら、入っていた意外なものは？" },
  { id: "other-classroom", kind: "other", text: "授業中に先生が言った、教室が静まり返った一言は？" },
  { id: "moshi-convenience-bento", kind: "moshi", text: "もしコンビニのおにぎりが喋れたら、棚で何と言っている？" },
  { id: "moshi-umbrella-stand-talk", kind: "moshi", text: "もし忘れられた傘が喋れたら、持ち主に何と言う？" },
  { id: "konna2-1", kind: "konna", text: "こんなコンビニ店員は嫌だ。どんなの？" },
  { id: "konna2-2", kind: "konna", text: "こんなタクシー運転手は嫌だ。どんなの？" },
  { id: "konna2-3", kind: "konna", text: "こんな美容師は嫌だ。どんなの？" },
  { id: "konna2-5", kind: "konna", text: "こんな引っ越し業者は嫌だ。どんなの？" },
  { id: "konna2-6", kind: "konna", text: "こんな宅配便は嫌だ。どんなの？" },
  { id: "konna2-7", kind: "konna", text: "こんなカラオケ店員は嫌だ。どんなの？" },
  { id: "konna2-8", kind: "konna", text: "こんな居酒屋は嫌だ。どんなの？" },
  { id: "konna2-9", kind: "konna", text: "こんな回転寿司は嫌だ。どんなの？" },
  { id: "konna2-10", kind: "konna", text: "こんな銭湯は嫌だ。どんなの？" },
  { id: "konna2-11", kind: "konna", text: "こんなプールは嫌だ。どんなの？" },
  { id: "konna2-12", kind: "konna", text: "こんなキャンプ場は嫌だ。どんなの？" },
  { id: "konna2-13", kind: "konna", text: "こんな動物園は嫌だ。どんなの？" },
  { id: "konna2-14", kind: "konna", text: "こんな水族館のショーは嫌だ。どんなの？" },
  { id: "konna2-15", kind: "konna", text: "こんなお化け屋敷は嫌だ。どんなの？" },
  { id: "konna2-16", kind: "konna", text: "こんな占い師は嫌だ。どんなの？" },
  { id: "konna2-17", kind: "konna", text: "こんな家庭教師は嫌だ。どんなの？" },
  { id: "konna2-18", kind: "konna", text: "こんな塾の先生は嫌だ。どんなの？" },
  { id: "konna2-19", kind: "konna", text: "こんな部活の顧問は嫌だ。どんなの？" },
  { id: "konna2-20", kind: "konna", text: "こんな生徒会長は嫌だ。どんなの？" },
  { id: "konna2-21", kind: "konna", text: "こんな町内会長は嫌だ。どんなの？" },
  { id: "konna2-22", kind: "konna", text: "こんな大家さんは嫌だ。どんなの？" },
  { id: "konna2-23", kind: "konna", text: "こんな不動産屋は嫌だ。どんなの？" },
  { id: "konna2-24", kind: "konna", text: "こんな銀行員は嫌だ。どんなの？" },
  { id: "konna2-25", kind: "konna", text: "こんな郵便局員は嫌だ。どんなの？" },
  { id: "konna2-26", kind: "konna", text: "こんな交番のお巡りさんは嫌だ。どんなの？" },
  { id: "konna2-27", kind: "konna", text: "こんな消防士は嫌だ。どんなの？" },
  { id: "konna2-28", kind: "konna", text: "こんな救急車は嫌だ。どんなの？" },
  { id: "konna2-29", kind: "konna", text: "こんなバスの運転手は嫌だ。どんなの？" },
  { id: "konna2-30", kind: "konna", text: "こんな飛行機のパイロットは嫌だ。どんなの？" },
  { id: "aruaru-1", kind: "aruaru", text: "コンビニバイトあるあるを教えて" },
  { id: "aruaru-2", kind: "aruaru", text: "満員電車あるあるを教えて" },
  { id: "aruaru-3", kind: "aruaru", text: "寝坊した朝あるあるを教えて" },
  { id: "aruaru-4", kind: "aruaru", text: "テスト前日あるあるを教えて" },
  { id: "aruaru-5", kind: "aruaru", text: "給食の時間あるあるを教えて" },
  { id: "aruaru-6", kind: "aruaru", text: "部活の朝練あるあるを教えて" },
  { id: "aruaru-7", kind: "aruaru", text: "オンライン会議あるあるを教えて" },
  { id: "aruaru-8", kind: "aruaru", text: "実家に帰省あるあるを教えて" },
  { id: "aruaru-9", kind: "aruaru", text: "一人暮らしあるあるを教えて" },
  { id: "aruaru-10", kind: "aruaru", text: "引っ越し初日あるあるを教えて" },
  { id: "aruaru-11", kind: "aruaru", text: "スーパーのレジ待ちあるあるを教えて" },
  { id: "aruaru-12", kind: "aruaru", text: "雨の日の傘あるあるを教えて" },
  { id: "aruaru-13", kind: "aruaru", text: "スマホの充電が1%あるあるを教えて" },
  { id: "aruaru-14", kind: "aruaru", text: "グループLINEあるあるを教えて" },
  { id: "aruaru-15", kind: "aruaru", text: "美容院での会話あるあるを教えて" },
  { id: "aruaru-16", kind: "aruaru", text: "歯医者の待合室あるあるを教えて" },
  { id: "aruaru-17", kind: "aruaru", text: "カラオケあるあるを教えて" },
  { id: "aruaru-18", kind: "aruaru", text: "居酒屋の注文あるあるを教えて" },
  { id: "aruaru-19", kind: "aruaru", text: "旅行の準備あるあるを教えて" },
  { id: "aruaru-20", kind: "aruaru", text: "大掃除あるあるを教えて" },
  { id: "aruaru-21", kind: "aruaru", text: "正月あるあるを教えて" },
  { id: "aruaru-22", kind: "aruaru", text: "夏休みの宿題あるあるを教えて" },
  { id: "aruaru-23", kind: "aruaru", text: "冬の布団から出られない朝あるあるを教えて" },
  { id: "aruaru-24", kind: "aruaru", text: "エレベーターで二人きりあるあるを教えて" },
  { id: "aruaru-25", kind: "aruaru", text: "自動販売機の前あるあるを教えて" },
  { id: "serifu-1", kind: "serifu", text: "「……で、結局どうなったの？」この前に何があった？" },
  { id: "serifu-2", kind: "serifu", text: "店員「申し訳ございません、その商品は…」続きをどうぞ" },
  { id: "serifu-3", kind: "serifu", text: "先生「今日は大事な話があります」その内容は？" },
  { id: "serifu-4", kind: "serifu", text: "母「ちょっと、こっち来なさい」何がバレた？" },
  { id: "serifu-5", kind: "serifu", text: "上司「君にしか頼めない仕事がある」その仕事とは？" },
  { id: "serifu-6", kind: "serifu", text: "「これ、誰の仕業？」と聞かれて全員が黙った理由は？" },
  { id: "serifu-7", kind: "serifu", text: "アナウンス「お客様にお知らせいたします」続きは？" },
  { id: "serifu-8", kind: "serifu", text: "「信じられないかもしれませんが…」何が起きた？" },
  { id: "serifu-9", kind: "serifu", text: "友達「今から言うこと、誰にも言わないで」その内容は？" },
  { id: "serifu-10", kind: "serifu", text: "医者「大丈夫です、ただの…」続きをどうぞ" },
  { id: "serifu-11", kind: "serifu", text: "「あれ、鍵どこやったっけ」このあと起きたことは？" },
  { id: "serifu-12", kind: "serifu", text: "彼女「私と仕事、どっちが大事なの？」最悪の答えは？" },
  { id: "serifu-13", kind: "serifu", text: "「本日のおすすめは…」店員が言った意外な一品は？" },
  { id: "serifu-14", kind: "serifu", text: "校長「諸君、私は…」続きをどうぞ" },
  { id: "serifu-15", kind: "serifu", text: "「3、2、1…」カウントダウンのあと何が起きた？" },
  { id: "serifu-16", kind: "serifu", text: "祖母「昔はねえ…」から始まる意外な話は？" },
  { id: "serifu-17", kind: "serifu", text: "「充電が切れる前に言うけど…」最後の一言は？" },
  { id: "serifu-18", kind: "serifu", text: "面接官「最後に何か質問はありますか？」攻めた質問は？" },
  { id: "serifu-19", kind: "serifu", text: "「犯人はこの中にいる！」探偵が指さしたのは誰？なぜ？" },
  { id: "serifu-20", kind: "serifu", text: "天気予報「明日の天気は…」衝撃の予報は？" },
  { id: "naming-1", kind: "naming", text: "寝坊しても間に合う目覚まし時計の商品名は？" },
  { id: "naming-2", kind: "naming", text: "絶対に売れなさそうなコンビニおにぎりの具と名前は？" },
  { id: "naming-3", kind: "naming", text: "行列ができるラーメン屋の店名は？" },
  { id: "naming-4", kind: "naming", text: "雨の日だけ開く傘屋さんの名前は？" },
  { id: "naming-5", kind: "naming", text: "猫が店長のカフェの名前は？" },
  { id: "naming-6", kind: "naming", text: "筋肉ムキムキの人が集まる銭湯の名前は？" },
  { id: "naming-7", kind: "naming", text: "一口で目が覚める眠気覚ましドリンクの名前は？" },
  { id: "naming-8", kind: "naming", text: "忘れ物が必ず見つかるサービスの名前は？" },
  { id: "naming-9", kind: "naming", text: "お母さんの小言を翻訳してくれるアプリの名前は？" },
  { id: "naming-10", kind: "naming", text: "満員電車を快適にする新商品の名前は？" },
  { id: "naming-11", kind: "naming", text: "宿題を代わりにやってくれるロボットの名前は？" },
  { id: "naming-12", kind: "naming", text: "冷蔵庫の残り物でごちそうを作る料理番組のタイトルは？" },
  { id: "naming-13", kind: "naming", text: "寝る前に読むと必ず眠くなる本のタイトルは？" },
  { id: "naming-14", kind: "naming", text: "カラオケで絶対に盛り上がる新曲のタイトルは？" },
  { id: "naming-15", kind: "naming", text: "宇宙人が経営する居酒屋の名前は？" },
  { id: "naming-16", kind: "naming", text: "忍者がやっている宅配サービスの名前は？" },
  { id: "naming-17", kind: "naming", text: "おじいちゃんが作ったスマホゲームのタイトルは？" },
  { id: "naming-18", kind: "naming", text: "行ったら二度と帰れない遊園地のアトラクション名は？" },
  { id: "naming-19", kind: "naming", text: "食べると10歳若返る飴の名前は？" },
  { id: "naming-20", kind: "naming", text: "上司の機嫌が分かる天気予報アプリの名前は？" },
  { id: "excuse-1", kind: "excuse", text: "遅刻したときの、思わず許してしまう言い訳は？" },
  { id: "excuse-2", kind: "excuse", text: "宿題を忘れたときの天才的な言い訳は？" },
  { id: "excuse-3", kind: "excuse", text: "ダイエット中にケーキを食べた言い訳は？" },
  { id: "excuse-4", kind: "excuse", text: "スマホを落として画面が割れた言い訳は？" },
  { id: "excuse-5", kind: "excuse", text: "約束をすっぽかしたときの言い訳は？" },
  { id: "excuse-6", kind: "excuse", text: "会議で寝てしまったときの言い訳は？" },
  { id: "excuse-7", kind: "excuse", text: "冷蔵庫のプリンを勝手に食べた言い訳は？" },
  { id: "excuse-8", kind: "excuse", text: "テストで0点を取ったときの言い訳は？" },
  { id: "excuse-9", kind: "excuse", text: "傘を電車に忘れたときの言い訳は？" },
  { id: "excuse-10", kind: "excuse", text: "財布を忘れてご飯を奢ってもらう言い訳は？" },
  { id: "excuse-11", kind: "excuse", text: "部屋が散らかっている理由の言い訳は？" },
  { id: "excuse-12", kind: "excuse", text: "ゲームをやりすぎて朝になった言い訳は？" },
  { id: "excuse-13", kind: "excuse", text: "洗濯物を干し忘れた言い訳は？" },
  { id: "excuse-14", kind: "excuse", text: "誕生日を忘れていたときの言い訳は？" },
  { id: "excuse-15", kind: "excuse", text: "遅れてきた配達員さんの言い訳は？" },
  { id: "moshi2-1", kind: "moshi", text: "もし学校のチャイムが歌だったら、どんな歌？" },
  { id: "moshi2-2", kind: "moshi", text: "もしコンビニが24時間じゃなくなったら、夜中に何が起きる？" },
  { id: "moshi2-3", kind: "moshi", text: "もし電車が喋れたら、満員のときに何と言う？" },
  { id: "moshi2-4", kind: "moshi", text: "もしお母さんが忍者だったら、家事はどうなる？" },
  { id: "moshi2-5", kind: "moshi", text: "もしスマホの充電が感情で減ったら、どんなとき減る？" },
  { id: "moshi2-6", kind: "moshi", text: "もし給食のメニューを生徒が決められたら、毎日何になる？" },
  { id: "moshi2-7", kind: "moshi", text: "もし雨がジュースだったら、傘はどう変わる？" },
  { id: "moshi2-8", kind: "moshi", text: "もし先生がロボットだったら、宿題はどうなる？" },
  { id: "moshi2-9", kind: "moshi", text: "もし冷蔵庫がダイエットを始めたら、中身はどうなる？" },
  { id: "moshi2-10", kind: "moshi", text: "もしエスカレーターが逆向きに動いたら、みんな何と言う？" },
  { id: "moshi2-11", kind: "moshi", text: "もし目覚ましが二度寝を勧めてきたら、何と言う？" },
  { id: "moshi2-12", kind: "moshi", text: "もし財布が喋れたら、買い物のときに何と言う？" },
  { id: "moshi2-13", kind: "moshi", text: "もしカラオケの採点が正直すぎたら、コメントは？" },
  { id: "moshi2-14", kind: "moshi", text: "もし信号が気分で色を変えたら、交差点はどうなる？" },
  { id: "moshi2-15", kind: "moshi", text: "もし布団が話しかけてきたら、朝に何と言う？" },
  { id: "other2-1", kind: "other", text: "コンビニで一番高い買い物をした人の正体は？" },
  { id: "other2-2", kind: "other", text: "エレベーターで一緒になった人が急に始めたことは？" },
  { id: "other2-3", kind: "other", text: "自動販売機の下に落ちていた意外なものは？" },
  { id: "other2-4", kind: "other", text: "教室の黒板に書いてあった謎の落書きは？" },
  { id: "other2-5", kind: "other", text: "おばあちゃんのバッグから出てきた意外なものは？" },
  { id: "other2-6", kind: "other", text: "満員電車で聞こえた衝撃の一言は？" },
  { id: "other2-7", kind: "other", text: "スーパーの試食コーナーで起きた事件は？" },
  { id: "other2-8", kind: "other", text: "引っ越し先の部屋に残されていたものは？" },
  { id: "other2-9", kind: "other", text: "カラオケで隣の部屋から聞こえた歌声の正体は？" },
  { id: "other2-10", kind: "other", text: "歯医者で口を開けたまま言われた一言は？" },
  { id: "other2-11", kind: "other", text: "卒業アルバムの寄せ書きで一番謎だった一文は？" },
  { id: "aruaru2-001", kind: "aruaru", text: "初詣の行列あるあるを教えて" },
  { id: "aruaru2-002", kind: "aruaru", text: "花見の場所取りあるあるを教えて" },
  { id: "aruaru2-003", kind: "aruaru", text: "バーベキューあるあるを教えて" },
  { id: "aruaru2-004", kind: "aruaru", text: "海水浴あるあるを教えて" },
  { id: "aruaru2-005", kind: "aruaru", text: "プールあるあるを教えて" },
  { id: "aruaru2-006", kind: "aruaru", text: "キャンプあるあるを教えて" },
  { id: "aruaru2-007", kind: "aruaru", text: "紅葉狩りあるあるを教えて" },
  { id: "aruaru2-008", kind: "aruaru", text: "雪かきあるあるを教えて" },
  { id: "aruaru2-009", kind: "aruaru", text: "梅雨の洗濯物あるあるを教えて" },
  { id: "aruaru2-010", kind: "aruaru", text: "台風の日あるあるを教えて" },
  { id: "aruaru2-011", kind: "aruaru", text: "猛暑日あるあるを教えて" },
  { id: "aruaru2-012", kind: "aruaru", text: "健康診断あるあるを教えて" },
  { id: "aruaru2-013", kind: "aruaru", text: "予防接種あるあるを教えて" },
  { id: "aruaru2-014", kind: "aruaru", text: "風邪をひいたときあるあるを教えて" },
  { id: "aruaru2-015", kind: "aruaru", text: "ジムの初日あるあるを教えて" },
  { id: "aruaru2-016", kind: "aruaru", text: "ランニングあるあるを教えて" },
  { id: "aruaru2-017", kind: "aruaru", text: "ヨガ教室あるあるを教えて" },
  { id: "aruaru2-018", kind: "aruaru", text: "温泉旅行あるあるを教えて" },
  { id: "aruaru2-019", kind: "aruaru", text: "新幹線の座席あるあるを教えて" },
  { id: "aruaru2-020", kind: "aruaru", text: "飛行機の機内あるあるを教えて" },
  { id: "aruaru2-021", kind: "aruaru", text: "高速道路のサービスエリアあるあるを教えて" },
  { id: "aruaru2-022", kind: "aruaru", text: "ドライブ中の渋滞あるあるを教えて" },
  { id: "aruaru2-023", kind: "aruaru", text: "自転車のパンクあるあるを教えて" },
  { id: "aruaru2-024", kind: "aruaru", text: "駅のホームで電車を待つときあるあるを教えて" },
  { id: "aruaru2-025", kind: "aruaru", text: "バスの車内あるあるを教えて" },
  { id: "aruaru2-026", kind: "aruaru", text: "タクシーの中あるあるを教えて" },
  { id: "aruaru2-027", kind: "aruaru", text: "役所の窓口待ちあるあるを教えて" },
  { id: "aruaru2-028", kind: "aruaru", text: "銀行ATMの列あるあるを教えて" },
  { id: "aruaru2-029", kind: "aruaru", text: "郵便局の窓口あるあるを教えて" },
  { id: "aruaru2-030", kind: "aruaru", text: "図書館で勉強あるあるを教えて" },
  { id: "aruaru2-031", kind: "aruaru", text: "映画館のポップコーンあるあるを教えて" },
  { id: "aruaru2-032", kind: "aruaru", text: "遊園地の行列あるあるを教えて" },
  { id: "aruaru2-033", kind: "aruaru", text: "水族館あるあるを教えて" },
  { id: "aruaru2-034", kind: "aruaru", text: "動物園あるあるを教えて" },
  { id: "aruaru2-035", kind: "aruaru", text: "美術館あるあるを教えて" },
  { id: "aruaru2-036", kind: "aruaru", text: "ライブ会場あるあるを教えて" },
  { id: "aruaru2-037", kind: "aruaru", text: "野球観戦あるあるを教えて" },
  { id: "aruaru2-038", kind: "aruaru", text: "サッカー観戦あるあるを教えて" },
  { id: "aruaru2-039", kind: "aruaru", text: "結婚式の受付あるあるを教えて" },
  { id: "aruaru2-040", kind: "aruaru", text: "同窓会あるあるを教えて" },
  { id: "aruaru2-041", kind: "aruaru", text: "忘年会あるあるを教えて" },
  { id: "aruaru2-042", kind: "aruaru", text: "新年会あるあるを教えて" },
  { id: "aruaru2-043", kind: "aruaru", text: "歓送迎会あるあるを教えて" },
  { id: "aruaru2-044", kind: "aruaru", text: "誕生日パーティーあるあるを教えて" },
  { id: "aruaru2-045", kind: "aruaru", text: "ハロウィンあるあるを教えて" },
  { id: "aruaru2-046", kind: "aruaru", text: "クリスマスあるあるを教えて" },
  { id: "aruaru2-047", kind: "aruaru", text: "バレンタインデーあるあるを教えて" },
  { id: "aruaru2-048", kind: "aruaru", text: "母の日・父の日あるあるを教えて" },
  { id: "aruaru2-049", kind: "aruaru", text: "敬老の日あるあるを教えて" },
  { id: "aruaru2-050", kind: "aruaru", text: "断捨離あるあるを教えて" },
  { id: "aruaru2-051", kind: "aruaru", text: "フリーマーケットあるあるを教えて" },
  { id: "aruaru2-052", kind: "aruaru", text: "フリマアプリの出品あるあるを教えて" },
  { id: "aruaru2-053", kind: "aruaru", text: "スマホの写真整理あるあるを教えて" },
  { id: "aruaru2-054", kind: "aruaru", text: "パスワード入力あるあるを教えて" },
  { id: "aruaru2-055", kind: "aruaru", text: "Wi-Fiがつながらないときあるあるを教えて" },
  { id: "aruaru2-056", kind: "aruaru", text: "パソコンのアップデートあるあるを教えて" },
  { id: "aruaru2-057", kind: "aruaru", text: "オンライン授業あるあるを教えて" },
  { id: "aruaru2-058", kind: "aruaru", text: "在宅勤務あるあるを教えて" },
  { id: "aruaru2-059", kind: "aruaru", text: "出張あるあるを教えて" },
  { id: "aruaru2-060", kind: "aruaru", text: "残業中の夜食あるあるを教えて" },
  { id: "aruaru2-061", kind: "aruaru", text: "朝礼あるあるを教えて" },
  { id: "aruaru2-062", kind: "aruaru", text: "修学旅行あるあるを教えて" },
  { id: "aruaru2-063", kind: "aruaru", text: "文化祭あるあるを教えて" },
  { id: "aruaru2-064", kind: "aruaru", text: "卒業式あるあるを教えて" },
  { id: "aruaru2-065", kind: "aruaru", text: "入学式あるあるを教えて" },
  { id: "aruaru2-066", kind: "aruaru", text: "始業式の朝あるあるを教えて" },
  { id: "aruaru2-067", kind: "aruaru", text: "夏祭りの屋台あるあるを教えて" },
  { id: "aruaru2-068", kind: "aruaru", text: "初売り・福袋あるあるを教えて" },
  { id: "aruaru2-069", kind: "aruaru", text: "セール会場あるあるを教えて" },
  { id: "aruaru2-070", kind: "aruaru", text: "試着室あるあるを教えて" },
  { id: "aruaru2-071", kind: "aruaru", text: "100円ショップあるあるを教えて" },
  { id: "aruaru2-072", kind: "aruaru", text: "ホームセンターあるあるを教えて" },
  { id: "aruaru2-073", kind: "aruaru", text: "本屋での立ち読みあるあるを教えて" },
  { id: "aruaru2-074", kind: "aruaru", text: "犬の散歩あるあるを教えて" },
  { id: "aruaru2-075", kind: "aruaru", text: "朝のゴミ出しあるあるを教えて" },
  { id: "serifu2-001", kind: "serifu", text: "駅員「この電車は…」続きをどうぞ" },
  { id: "serifu2-002", kind: "serifu", text: "パイロット「機長からお知らせします」意外な内容は？" },
  { id: "serifu2-003", kind: "serifu", text: "バスの運転手「次の停留所は…」衝撃の案内は？" },
  { id: "serifu2-004", kind: "serifu", text: "店長「実はこの店には秘密があって…」その秘密とは？" },
  { id: "serifu2-005", kind: "serifu", text: "祖父「わしの若い頃はな…」意外な武勇伝は？" },
  { id: "serifu2-006", kind: "serifu", text: "幼稚園児「先生、あのね…」衝撃の報告は？" },
  { id: "serifu2-007", kind: "serifu", text: "飼い猫の「にゃーん」を翻訳したら、何と言っていた？" },
  { id: "serifu2-008", kind: "serifu", text: "ロボット「私には感情が…」続きをどうぞ" },
  { id: "serifu2-009", kind: "serifu", text: "幽霊「うらめしや〜」の次に言った意外な一言は？" },
  { id: "serifu2-010", kind: "serifu", text: "サンタ「今年のプレゼントは…」続きをどうぞ" },
  { id: "serifu2-011", kind: "serifu", text: "占い師「あなたには…が見えます」何が見えた？" },
  { id: "serifu2-012", kind: "serifu", text: "魔法使い「呪文を間違えた！」何が起きた？" },
  { id: "serifu2-013", kind: "serifu", text: "海賊「宝の地図には…」意外な注意書きは？" },
  { id: "serifu2-014", kind: "serifu", text: "探偵「証拠は揃いました」意外な証拠は？" },
  { id: "serifu2-015", kind: "serifu", text: "犯人「まさかバレるとは…」何でバレた？" },
  { id: "serifu2-016", kind: "serifu", text: "裁判官「静粛に！」そのあと起きたことは？" },
  { id: "serifu2-017", kind: "serifu", text: "優勝選手「勝因は…」インタビューでの意外な答えは？" },
  { id: "serifu2-018", kind: "serifu", text: "チームの監督「今日の作戦は…」驚きの作戦は？" },
  { id: "serifu2-019", kind: "serifu", text: "スポーツ実況「これはすごい！」何が起きた？" },
  { id: "serifu2-020", kind: "serifu", text: "アナウンサー「速報です」意外なニュースは？" },
  { id: "serifu2-021", kind: "serifu", text: "先生「テストの結果を返します」そのあとの一言は？" },
  { id: "serifu2-022", kind: "serifu", text: "部長「この数字、どういうことかね？」部下の珍回答は？" },
  { id: "serifu2-023", kind: "serifu", text: "先輩「社会人の基本はな…」意外な教えは？" },
  { id: "serifu2-024", kind: "serifu", text: "新入社員「質問があります」攻めた質問は？" },
  { id: "serifu2-025", kind: "serifu", text: "お客様「責任者を呼んでください」その理由は？" },
  { id: "serifu2-026", kind: "serifu", text: "配達員「お届け物です」意外な中身は？" },
  { id: "serifu2-027", kind: "serifu", text: "警察官「ちょっとお話をうかがいます」何の話？" },
  { id: "serifu2-028", kind: "serifu", text: "消防士「避難してください！」意外な避難の理由は？" },
  { id: "serifu2-029", kind: "serifu", text: "薬剤師「このお薬は…」意外な注意事項は？" },
  { id: "serifu2-030", kind: "serifu", text: "美容師「今日はどうされますか？」客の意外な注文は？" },
  { id: "serifu2-031", kind: "serifu", text: "タクシー運転手「どちらまで？」客の意外な答えは？" },
  { id: "serifu2-032", kind: "serifu", text: "車掌「車内検札をいたします」乗客の珍しい反応は？" },
  { id: "serifu2-033", kind: "serifu", text: "客室乗務員「何かお困りですか？」乗客の困りごとは？" },
  { id: "serifu2-034", kind: "serifu", text: "ホテルのフロント「ご予約のお名前は？」意外な答えは？" },
  { id: "serifu2-035", kind: "serifu", text: "シェフ「味はいかがですか？」客の意外な一言は？" },
  { id: "serifu2-036", kind: "serifu", text: "寿司職人「おまかせで承りました」出した意外なネタは？" },
  { id: "serifu2-037", kind: "serifu", text: "バーテンダー「いつものですか？」常連客の答えは？" },
  { id: "serifu2-038", kind: "serifu", text: "図書館員「お静かにお願いします」そのあと起きたことは？" },
  { id: "serifu2-039", kind: "serifu", text: "郵便配達員「速達です」受け取った人の反応は？" },
  { id: "serifu2-040", kind: "serifu", text: "引っ越し業者「この箱、中身は何ですか？」客の答えは？" },
  { id: "serifu2-041", kind: "serifu", text: "修理屋「故障の原因が分かりました」意外な原因は？" },
  { id: "serifu2-042", kind: "serifu", text: "大工「この家には欠陥がありまして…」その欠陥とは？" },
  { id: "serifu2-043", kind: "serifu", text: "農家「今年の出来は…」意外な報告は？" },
  { id: "serifu2-044", kind: "serifu", text: "漁師「今日の大物は…」釣れた意外なものは？" },
  { id: "serifu2-045", kind: "serifu", text: "登山ガイド「頂上まであと少しです」そのあと起きたことは？" },
  { id: "serifu2-046", kind: "serifu", text: "キャンプ場の管理人「夜間のご注意ですが…」意外な注意事項は？" },
  { id: "serifu2-047", kind: "serifu", text: "温泉の番頭「お湯加減はいかがですか？」客の答えは？" },
  { id: "serifu2-048", kind: "serifu", text: "銭湯の常連「あんた、若いねえ」続きの一言は？" },
  { id: "serifu2-049", kind: "serifu", text: "結婚式の司会「それでは新郎からご挨拶を」意外な挨拶は？" },
  { id: "serifu2-050", kind: "serifu", text: "卒業式の送辞「先輩方へ…」意外な内容は？" },
  { id: "serifu2-051", kind: "serifu", text: "入学式の新入生代表「誓いの言葉」意外な誓いは？" },
  { id: "serifu2-052", kind: "serifu", text: "運動会のアナウンス「次の競技は…」意外な競技は？" },
  { id: "serifu2-053", kind: "serifu", text: "学芸会のナレーション「むかしむかし…」意外な展開は？" },
  { id: "serifu2-054", kind: "serifu", text: "ラジオDJ「リクエスト曲は…」意外な曲名は？" },
  { id: "serifu2-055", kind: "serifu", text: "テレビ通販「なんと今回は！」意外な特典は？" },
  { id: "serifu2-056", kind: "serifu", text: "オークションの司会「さあ、いくらから？」意外な出品物は？" },
  { id: "serifu2-057", kind: "serifu", text: "クイズ番組の司会「ファイナルアンサー？」挑戦者の珍回答は？" },
  { id: "serifu2-058", kind: "serifu", text: "宝くじ売り場「当選番号は…」聞いた人の反応は？" },
  { id: "serifu2-059", kind: "serifu", text: "駅の売店「発車まであと少しです」客が買った意外なものは？" },
  { id: "serifu2-060", kind: "serifu", text: "道の駅の店員「地元の名物は…」意外な名物は？" },
  { id: "serifu2-061", kind: "serifu", text: "電話の相手「もしもし、実は…」衝撃の告白は？" },
  { id: "serifu2-062", kind: "serifu", text: "留守番電話「ピーっという発信音のあとに…」意外なメッセージは？" },
  { id: "serifu2-063", kind: "serifu", text: "スマホの音声アシスタント「はい、何でしょう？」意外な回答は？" },
  { id: "serifu2-064", kind: "serifu", text: "ドラマのナレーション「そのとき、事件は起きた」意外な事件は？" },
  { id: "serifu2-065", kind: "serifu", text: "昔話の語り手「めでたしめでたし」の前に起きた意外なことは？" },
  { id: "serifu2-066", kind: "serifu", text: "ヒーロー「正義は勝つ！」悪役の意外な返事は？" },
  { id: "serifu2-067", kind: "serifu", text: "悪役「ふははは…」意外な弱点の告白は？" },
  { id: "serifu2-068", kind: "serifu", text: "お姫様「助けて！」駆けつけたのは誰？" },
  { id: "serifu2-069", kind: "serifu", text: "王様「余の宝は…」意外な宝物は？" },
  { id: "serifu2-070", kind: "serifu", text: "忍者「拙者の任務は…」意外な任務は？" },
  { id: "serifu2-071", kind: "serifu", text: "侍「拙者、不覚…」何があった？" },
  { id: "serifu2-072", kind: "serifu", text: "宇宙人「地球の皆さん、こんにちは」第一声の続きは？" },
  { id: "serifu2-073", kind: "serifu", text: "未来人「その道具は危険だ」何の道具のこと？" },
  { id: "serifu2-074", kind: "serifu", text: "タイムトラベラー「歴史が変わってしまう！」何をした？" },
  { id: "serifu2-075", kind: "serifu", text: "ドローン「配送が完了しました」意外な届け先は？" },
  { id: "serifu2-076", kind: "serifu", text: "眼鏡屋「視力検査の結果は…」意外な結果は？" },
  { id: "serifu2-077", kind: "serifu", text: "靴屋「サイズはいかがですか？」客の答えは？" },
  { id: "serifu2-078", kind: "serifu", text: "花屋「どなたへのお花ですか？」客の答えは？" },
  { id: "serifu2-079", kind: "serifu", text: "本屋の店員「お探しの本はございますか？」客の探し物は？" },
  { id: "serifu2-080", kind: "serifu", text: "駄菓子屋のおばちゃん「毎度！」子どもの意外な注文は？" },
  { id: "konna2-001", kind: "konna", text: "こんなスーパーは嫌だ。どんなの？" },
  { id: "konna2-002", kind: "konna", text: "こんなドラッグストアは嫌だ。どんなの？" },
  { id: "konna2-003", kind: "konna", text: "こんな本屋は嫌だ。どんなの？" },
  { id: "konna2-004", kind: "konna", text: "こんな文房具屋は嫌だ。どんなの？" },
  { id: "konna2-005", kind: "konna", text: "こんな花屋は嫌だ。どんなの？" },
  { id: "konna2-006", kind: "konna", text: "こんなケーキ屋は嫌だ。どんなの？" },
  { id: "konna2-007", kind: "konna", text: "こんな焼肉屋は嫌だ。どんなの？" },
  { id: "konna2-008", kind: "konna", text: "こんなファミレスは嫌だ。どんなの？" },
  { id: "konna2-009", kind: "konna", text: "こんなカフェは嫌だ。どんなの？" },
  { id: "konna2-010", kind: "konna", text: "こんな牛丼屋は嫌だ。どんなの？" },
  { id: "konna2-011", kind: "konna", text: "こんなピザ屋は嫌だ。どんなの？" },
  { id: "konna2-012", kind: "konna", text: "こんなハンバーガーショップは嫌だ。どんなの？" },
  { id: "konna2-013", kind: "konna", text: "こんな定食屋は嫌だ。どんなの？" },
  { id: "konna2-014", kind: "konna", text: "こんなカレー屋は嫌だ。どんなの？" },
  { id: "konna2-015", kind: "konna", text: "こんなお好み焼き屋は嫌だ。どんなの？" },
  { id: "konna2-016", kind: "konna", text: "こんなたこ焼き屋は嫌だ。どんなの？" },
  { id: "konna2-017", kind: "konna", text: "こんな駄菓子屋は嫌だ。どんなの？" },
  { id: "konna2-018", kind: "konna", text: "こんな八百屋は嫌だ。どんなの？" },
  { id: "konna2-019", kind: "konna", text: "こんな魚屋は嫌だ。どんなの？" },
  { id: "konna2-020", kind: "konna", text: "こんな肉屋は嫌だ。どんなの？" },
  { id: "konna2-021", kind: "konna", text: "こんなクリーニング店は嫌だ。どんなの？" },
  { id: "konna2-022", kind: "konna", text: "こんなコインランドリーは嫌だ。どんなの？" },
  { id: "konna2-023", kind: "konna", text: "こんな靴屋は嫌だ。どんなの？" },
  { id: "konna2-024", kind: "konna", text: "こんな眼鏡屋は嫌だ。どんなの？" },
  { id: "konna2-025", kind: "konna", text: "こんなペットショップは嫌だ。どんなの？" },
  { id: "konna2-026", kind: "konna", text: "こんなホームセンターは嫌だ。どんなの？" },
  { id: "konna2-027", kind: "konna", text: "こんな家電量販店は嫌だ。どんなの？" },
  { id: "konna2-028", kind: "konna", text: "こんな100円ショップは嫌だ。どんなの？" },
  { id: "konna2-029", kind: "konna", text: "こんなリサイクルショップは嫌だ。どんなの？" },
  { id: "konna2-030", kind: "konna", text: "こんなゲームセンターは嫌だ。どんなの？" },
  { id: "konna2-031", kind: "konna", text: "こんなボウリング場は嫌だ。どんなの？" },
  { id: "konna2-032", kind: "konna", text: "こんなカラオケボックスは勘弁してほしい。どんなの？" },
  { id: "konna2-033", kind: "konna", text: "こんなネットカフェは嫌だ。どんなの？" },
  { id: "konna2-034", kind: "konna", text: "こんなサウナは嫌だ。どんなの？" },
  { id: "konna2-035", kind: "konna", text: "こんなスキー場には行きたくない。どんなの？" },
  { id: "konna2-036", kind: "konna", text: "こんな海水浴場は嫌だ。どんなの？" },
  { id: "konna2-037", kind: "konna", text: "こんなイチゴ狩り農園は嫌だ。どんなの？" },
  { id: "konna2-038", kind: "konna", text: "こんな植物園は嫌だ。どんなの？" },
  { id: "konna2-039", kind: "konna", text: "こんな美術館は嫌だ。どんなの？" },
  { id: "konna2-040", kind: "konna", text: "こんな博物館は嫌だ。どんなの？" },
  { id: "konna2-041", kind: "konna", text: "こんなプラネタリウムは嫌だ。どんなの？" },
  { id: "konna2-042", kind: "konna", text: "こんなお城には行きたくない。どんなの？" },
  { id: "konna2-043", kind: "konna", text: "こんな空港は嫌だ。どんなの？" },
  { id: "konna2-044", kind: "konna", text: "こんな駅は嫌だ。どんなの？" },
  { id: "konna2-045", kind: "konna", text: "こんな駐車場は嫌だ。どんなの？" },
  { id: "konna2-046", kind: "konna", text: "こんなガソリンスタンドは嫌だ。どんなの？" },
  { id: "konna2-047", kind: "konna", text: "こんな新幹線は嫌だ。どんなの？" },
  { id: "konna2-048", kind: "konna", text: "こんな観覧車は嫌だ。どんなの？" },
  { id: "konna2-049", kind: "konna", text: "こんなジェットコースターは嫌だ。どんなの？" },
  { id: "konna2-050", kind: "konna", text: "こんなスケートリンクは嫌だ。どんなの？" },
  { id: "konna2-051", kind: "konna", text: "こんなゴルフ場は嫌だ。どんなの？" },
  { id: "konna2-052", kind: "konna", text: "こんなバッティングセンターは嫌だ。どんなの？" },
  { id: "konna2-053", kind: "konna", text: "こんなスポーツジムには行きたくない。どんなの？" },
  { id: "konna2-054", kind: "konna", text: "こんな動物病院は嫌だ。どんなの？" },
  { id: "konna2-055", kind: "konna", text: "こんな猫カフェには行きたくない。どんなの？" },
  { id: "konna2-056", kind: "konna", text: "こんな保育園は嫌だ。どんなの？" },
  { id: "konna2-057", kind: "konna", text: "こんな幼稚園は嫌だ。どんなの？" },
  { id: "konna2-058", kind: "konna", text: "こんな小学校は嫌だ。どんなの？" },
  { id: "konna2-059", kind: "konna", text: "こんな大学は嫌だ。どんなの？" },
  { id: "konna2-060", kind: "konna", text: "こんなピアノ教室は嫌だ。どんなの？" },
  { id: "konna2-061", kind: "konna", text: "こんな英会話教室は嫌だ。どんなの？" },
  { id: "konna2-062", kind: "konna", text: "こんな料理教室は嫌だ。どんなの？" },
  { id: "konna2-063", kind: "konna", text: "こんな書道教室は嫌だ。どんなの？" },
  { id: "konna2-064", kind: "konna", text: "こんなスイミングスクールは嫌だ。どんなの？" },
  { id: "konna2-065", kind: "konna", text: "こんな空手道場は嫌だ。どんなの？" },
  { id: "konna2-066", kind: "konna", text: "こんな部活には入りたくない。どんなの？" },
  { id: "konna2-067", kind: "konna", text: "こんな大学のゼミには参加したくない。どんなの？" },
  { id: "konna2-068", kind: "konna", text: "こんな市役所には行きたくない。どんなの？" },
  { id: "konna2-069", kind: "konna", text: "こんな裁判所は嫌だ。どんなの？" },
  { id: "konna2-070", kind: "konna", text: "こんな教習所には行きたくない。どんなの？" },
  { id: "konna2-071", kind: "konna", text: "こんな眼科は嫌だ。どんなの？" },
  { id: "konna2-072", kind: "konna", text: "こんな耳鼻科は嫌だ。どんなの？" },
  { id: "konna2-073", kind: "konna", text: "こんな調剤薬局は嫌だ。どんなの？" },
  { id: "konna2-074", kind: "konna", text: "こんな整骨院は嫌だ。どんなの？" },
  { id: "konna2-075", kind: "konna", text: "こんなネイルサロンは嫌だ。どんなの？" },
  { id: "konna2-076", kind: "konna", text: "こんなエステサロンは嫌だ。どんなの？" },
  { id: "konna2-077", kind: "konna", text: "こんなマッサージ店は嫌だ。どんなの？" },
  { id: "konna2-078", kind: "konna", text: "こんな健康診断は勘弁してほしい。どんなの？" },
  { id: "konna2-079", kind: "konna", text: "こんな看護師は嫌だ。どんなの？" },
  { id: "konna2-080", kind: "konna", text: "こんな保育士は嫌だ。どんなの？" },
  { id: "konna2-081", kind: "konna", text: "こんな介護士はごめんだ。どんなの？" },
  { id: "konna2-082", kind: "konna", text: "こんな薬剤師は嫌だ。どんなの？" },
  { id: "konna2-083", kind: "konna", text: "こんな大工は嫌だ。どんなの？" },
  { id: "konna2-084", kind: "konna", text: "こんな水道屋さんは嫌だ。どんなの？" },
  { id: "konna2-085", kind: "konna", text: "こんな庭師は嫌だ。どんなの？" },
  { id: "konna2-086", kind: "konna", text: "こんな農家は嫌だ。どんなの？" },
  { id: "konna2-087", kind: "konna", text: "こんな漁師は嫌だ。どんなの？" },
  { id: "konna2-088", kind: "konna", text: "こんな警備員は嫌だ。どんなの？" },
  { id: "konna2-089", kind: "konna", text: "こんな清掃員は嫌だ。どんなの？" },
  { id: "konna2-090", kind: "konna", text: "こんな新聞配達員は嫌だ。どんなの？" },
  { id: "konna2-091", kind: "konna", text: "こんなカメラマンは嫌だ。どんなの？" },
  { id: "konna2-092", kind: "konna", text: "こんなイラストレーターは嫌だ。どんなの？" },
  { id: "konna2-093", kind: "konna", text: "こんなデザイナーは嫌だ。どんなの？" },
  { id: "konna2-094", kind: "konna", text: "こんなプログラマーは嫌だ。どんなの？" },
  { id: "konna2-095", kind: "konna", text: "こんな編集者は嫌だ。どんなの？" },
  { id: "konna2-096", kind: "konna", text: "こんな通訳は嫌だ。どんなの？" },
  { id: "konna2-097", kind: "konna", text: "こんな落語家は嫌だ。どんなの？" },
  { id: "konna2-098", kind: "konna", text: "こんなマジシャンは嫌だ。どんなの？" },
  { id: "konna2-099", kind: "konna", text: "こんな歌手は嫌だ。どんなの？" },
  { id: "konna2-100", kind: "konna", text: "こんなアイドルは嫌だ。どんなの？" },
  { id: "konna2-101", kind: "konna", text: "こんな声優は嫌だ。どんなの？" },
  { id: "konna2-102", kind: "konna", text: "こんなサッカー選手は嫌だ。どんなの？" },
  { id: "konna2-103", kind: "konna", text: "こんな力士は勘弁してほしい。どんなの？" },
  { id: "konna2-104", kind: "konna", text: "こんな審判はごめんだ。どんなの？" },
  { id: "konna2-105", kind: "konna", text: "こんな探偵は嫌だ。どんなの？" },
  { id: "konna2-106", kind: "konna", text: "こんな弁護士は嫌だ。どんなの？" },
  { id: "konna2-107", kind: "konna", text: "こんな税理士は嫌だ。どんなの？" },
  { id: "konna2-108", kind: "konna", text: "こんな客室乗務員は嫌だ。どんなの？" },
  { id: "konna2-109", kind: "konna", text: "こんな車掌は嫌だ。どんなの？" },
  { id: "konna2-110", kind: "konna", text: "こんな駅員は嫌だ。どんなの？" },
  { id: "konna2-111", kind: "konna", text: "こんな宇宙飛行士は嫌だ。どんなの？" },
  { id: "konna2-112", kind: "konna", text: "こんな発明家は嫌だ。どんなの？" },
  { id: "konna2-113", kind: "konna", text: "こんな動画配信者は勘弁してほしい。どんなの？" },
  { id: "konna2-114", kind: "konna", text: "こんなパティシエは嫌だ。どんなの？" },
  { id: "konna2-115", kind: "konna", text: "こんな卒業式には参加したくない。どんなの？" },
  { id: "konna2-116", kind: "konna", text: "こんな入学式は嫌だ。どんなの？" },
  { id: "konna2-117", kind: "konna", text: "こんな文化祭は嫌だ。どんなの？" },
  { id: "konna2-118", kind: "konna", text: "こんな修学旅行は嫌だ。どんなの？" },
  { id: "konna2-119", kind: "konna", text: "こんな遠足は嫌だ。どんなの？" },
  { id: "konna2-120", kind: "konna", text: "こんな合唱コンクールは嫌だ。どんなの？" },
  { id: "konna2-121", kind: "konna", text: "こんなピアノの発表会は嫌だ。どんなの？" },
  { id: "konna2-122", kind: "konna", text: "こんな参観日は嫌だ。どんなの？" },
  { id: "konna2-123", kind: "konna", text: "こんな三者面談は嫌だ。どんなの？" },
  { id: "konna2-124", kind: "konna", text: "こんな避難訓練は嫌だ。どんなの？" },
  { id: "konna2-125", kind: "konna", text: "こんな入社式は嫌だ。どんなの？" },
  { id: "konna2-126", kind: "konna", text: "こんな新入社員研修は嫌だ。どんなの？" },
  { id: "konna2-127", kind: "konna", text: "こんな忘年会には参加したくない。どんなの？" },
  { id: "konna2-128", kind: "konna", text: "こんな送別会は嫌だ。どんなの？" },
  { id: "konna2-129", kind: "konna", text: "こんなお花見には参加したくない。どんなの？" },
  { id: "konna2-130", kind: "konna", text: "こんな花火大会は嫌だ。どんなの？" },
  { id: "konna2-131", kind: "konna", text: "こんな夏祭りは嫌だ。どんなの？" },
  { id: "konna2-132", kind: "konna", text: "こんなハロウィンはごめんだ。どんなの？" },
  { id: "konna2-133", kind: "konna", text: "こんなクリスマスパーティーは嫌だ。どんなの？" },
  { id: "konna2-134", kind: "konna", text: "こんな誕生日会は嫌だ。どんなの？" },
  { id: "konna2-135", kind: "konna", text: "こんな同窓会には参加したくない。どんなの？" },
  { id: "konna2-136", kind: "konna", text: "こんなマラソン大会は勘弁してほしい。どんなの？" },
  { id: "konna2-137", kind: "konna", text: "こんな餅つき大会は嫌だ。どんなの？" },
  { id: "konna2-138", kind: "konna", text: "こんなフリーマーケットは嫌だ。どんなの？" },
  { id: "konna2-139", kind: "konna", text: "こんなバザーは嫌だ。どんなの？" },
  { id: "konna2-140", kind: "konna", text: "こんな福袋は嫌だ。どんなの？" },
  { id: "konna2-141", kind: "konna", text: "こんな初デートはごめんだ。どんなの？" },
  { id: "konna2-142", kind: "konna", text: "こんな告白は嫌だ。どんなの？" },
  { id: "konna2-143", kind: "konna", text: "こんなプロポーズは勘弁してほしい。どんなの？" },
  { id: "konna2-144", kind: "konna", text: "こんなバレンタインデーは嫌だ。どんなの？" },
  { id: "konna2-145", kind: "konna", text: "こんなエイプリルフールは嫌だ。どんなの？" },
  { id: "konna2-146", kind: "konna", text: "こんな成人式は嫌だ。どんなの？" },
  { id: "konna2-147", kind: "konna", text: "こんな七五三は嫌だ。どんなの？" },
  { id: "konna2-148", kind: "konna", text: "こんな節分は嫌だ。どんなの？" },
  { id: "konna2-149", kind: "konna", text: "こんなお盆は嫌だ。どんなの？" },
  { id: "konna2-150", kind: "konna", text: "こんな大晦日はごめんだ。どんなの？" },
  { id: "konna2-151", kind: "konna", text: "こんな大掃除は嫌だ。どんなの？" },
  { id: "konna2-152", kind: "konna", text: "こんなお見舞いは嫌だ。どんなの？" },
  { id: "konna2-153", kind: "konna", text: "こんな球技大会には参加したくない。どんなの？" },
  { id: "konna2-154", kind: "konna", text: "こんなクイズ大会は嫌だ。どんなの？" },
  { id: "konna2-155", kind: "konna", text: "こんな冷蔵庫は使いたくない。どんなの？" },
  { id: "konna2-156", kind: "konna", text: "こんな洗濯機は嫌だ。どんなの？" },
  { id: "konna2-157", kind: "konna", text: "こんな電子レンジは嫌だ。どんなの？" },
  { id: "konna2-158", kind: "konna", text: "こんな炊飯器は嫌だ。どんなの？" },
  { id: "konna2-159", kind: "konna", text: "こんなエアコンは使いたくない。どんなの？" },
  { id: "konna2-160", kind: "konna", text: "こんなこたつは嫌だ。どんなの？" },
  { id: "konna2-161", kind: "konna", text: "こんなテレビは嫌だ。どんなの？" },
  { id: "konna2-162", kind: "konna", text: "こんなパソコンは嫌だ。どんなの？" },
  { id: "konna2-163", kind: "konna", text: "こんなスマホは使いたくない。どんなの？" },
  { id: "konna2-164", kind: "konna", text: "こんなWi-Fiルーターは嫌だ。どんなの？" },
  { id: "konna2-165", kind: "konna", text: "こんなプリンターは嫌だ。どんなの？" },
  { id: "konna2-166", kind: "konna", text: "こんなドライヤーは嫌だ。どんなの？" },
  { id: "konna2-167", kind: "konna", text: "こんな体重計は嫌だ。どんなの？" },
  { id: "konna2-168", kind: "konna", text: "こんな枕は嫌だ。どんなの？" },
  { id: "konna2-169", kind: "konna", text: "こんなソファは嫌だ。どんなの？" },
  { id: "konna2-170", kind: "konna", text: "こんな傘はごめんだ。どんなの？" },
  { id: "konna2-171", kind: "konna", text: "こんなリュックは嫌だ。どんなの？" },
  { id: "konna2-172", kind: "konna", text: "こんな財布は嫌だ。どんなの？" },
  { id: "konna2-173", kind: "konna", text: "こんな自転車は嫌だ。どんなの？" },
  { id: "konna2-174", kind: "konna", text: "こんな車には乗りたくない。どんなの？" },
  { id: "konna2-175", kind: "konna", text: "こんなベビーカーは嫌だ。どんなの？" },
  { id: "konna2-176", kind: "konna", text: "こんなポストは嫌だ。どんなの？" },
  { id: "konna2-177", kind: "konna", text: "こんなインターホンは嫌だ。どんなの？" },
  { id: "konna2-178", kind: "konna", text: "こんなトイレはごめんだ。どんなの？" },
  { id: "konna2-179", kind: "konna", text: "こんな自動ドアは嫌だ。どんなの？" },
  { id: "konna2-180", kind: "konna", text: "こんなエスカレーターは嫌だ。どんなの？" },
  { id: "konna2-181", kind: "konna", text: "こんなATMは使いたくない。どんなの？" },
  { id: "konna2-182", kind: "konna", text: "こんな券売機は嫌だ。どんなの？" },
  { id: "konna2-183", kind: "konna", text: "こんなセルフレジは勘弁してほしい。どんなの？" },
  { id: "konna2-184", kind: "konna", text: "こんなガチャガチャはごめんだ。どんなの？" },
  { id: "konna2-185", kind: "konna", text: "こんなクレーンゲームは嫌だ。どんなの？" },
  { id: "konna2-186", kind: "konna", text: "こんなプリクラは嫌だ。どんなの？" },
  { id: "konna2-187", kind: "konna", text: "こんなコピー機は嫌だ。どんなの？" },
  { id: "konna2-188", kind: "konna", text: "こんなはんこは嫌だ。どんなの？" },
  { id: "konna2-189", kind: "konna", text: "こんなカーナビは嫌だ。どんなの？" },
  { id: "konna2-190", kind: "konna", text: "こんな防犯カメラは嫌だ。どんなの？" },
  { id: "konna2-191", kind: "konna", text: "こんなスマートスピーカーは嫌だ。どんなの？" },
  { id: "konna2-192", kind: "konna", text: "こんな地図アプリは嫌だ。どんなの？" },
  { id: "konna2-193", kind: "konna", text: "こんな通販サイトは嫌だ。どんなの？" },
  { id: "konna2-194", kind: "konna", text: "こんなフリマアプリは嫌だ。どんなの？" },
  { id: "konna2-195", kind: "konna", text: "こんなフードデリバリーは嫌だ。どんなの？" },
  { id: "konna2-196", kind: "konna", text: "こんなスマホゲームは嫌だ。どんなの？" },
  { id: "konna2-197", kind: "konna", text: "こんな宿題は勘弁してほしい。どんなの？" },
  { id: "konna2-198", kind: "konna", text: "こんな通知表は嫌だ。どんなの？" },
  { id: "konna2-199", kind: "konna", text: "こんなランドセルは嫌だ。どんなの？" },
  { id: "konna2-200", kind: "konna", text: "こんな残業はごめんだ。どんなの？" },
  { id: "moshi2-001", kind: "moshi", text: "もしペンギンが南極から引っ越したくなったら、理由は？" },
  { id: "moshi2-002", kind: "moshi", text: "もしゾウがダイエットを決意したら、最初の目標は？" },
  { id: "moshi2-003", kind: "moshi", text: "もしカメが大急ぎで走っていたら、何があった？" },
  { id: "moshi2-004", kind: "moshi", text: "もしハトが伝書係を辞めたくなったら、理由は？" },
  { id: "moshi2-005", kind: "moshi", text: "もしフクロウが昼の会社に転職したら、困ることは？" },
  { id: "moshi2-006", kind: "moshi", text: "もしタコが握手を求められたら、どうする？" },
  { id: "moshi2-007", kind: "moshi", text: "もしサメが歯医者に行ったら、先生に何と言われる？" },
  { id: "moshi2-008", kind: "moshi", text: "もしミツバチが長期休暇を取ったら、巣のみんなの反応は？" },
  { id: "moshi2-009", kind: "moshi", text: "もしクモが巣作りをサボったら、言い訳は？" },
  { id: "moshi2-010", kind: "moshi", text: "もしカエルが合唱団を辞めたら、理由は？" },
  { id: "moshi2-011", kind: "moshi", text: "もしヘビが自分の体を結んでほどけなくなったら、誰に助けを求める？" },
  { id: "moshi2-012", kind: "moshi", text: "もしイルカが水族館を辞めて独立したら、何の店を開く？" },
  { id: "moshi2-013", kind: "moshi", text: "もしキリンがマフラーを買うとしたら、長さはどれくらい？" },
  { id: "moshi2-014", kind: "moshi", text: "もしウサギが競争をやめたら、カメに何と言う？" },
  { id: "moshi2-015", kind: "moshi", text: "もしパンダが笹以外のものに目覚めたら、最初に食べるのは？" },
  { id: "moshi2-016", kind: "moshi", text: "もしコアラが木から降りて冒険に出たら、行き先は？" },
  { id: "moshi2-017", kind: "moshi", text: "もしカンガルーのポケットが空っぽになったら、何が起きた？" },
  { id: "moshi2-018", kind: "moshi", text: "もしゴリラが静かにしてほしいとき、どうやって伝える？" },
  { id: "moshi2-019", kind: "moshi", text: "もしニワトリが朝寝坊したら、農場のみんなはどうする？" },
  { id: "moshi2-020", kind: "moshi", text: "もしアヒルが泳ぎのレッスンを開いたら、生徒は誰？" },
  { id: "moshi2-021", kind: "moshi", text: "もし羊が毛を刈られた直後に鏡を見たら、一言は？" },
  { id: "moshi2-022", kind: "moshi", text: "もし豚が貯金箱のモデルを辞めたら、理由は？" },
  { id: "moshi2-023", kind: "moshi", text: "もし馬がタクシー業を始めたら、料金はどう決める？" },
  { id: "moshi2-024", kind: "moshi", text: "もし牛がモノマネ芸人になったら、得意ネタは？" },
  { id: "moshi2-025", kind: "moshi", text: "もしタヌキが化けるのに失敗したら、どこでバレる？" },
  { id: "moshi2-026", kind: "moshi", text: "もしキツネがうどん屋を開いたら、看板メニューは？" },
  { id: "moshi2-027", kind: "moshi", text: "もし蝶が引っ越しをしたら、荷物はどうやって運ぶ？" },
  { id: "moshi2-028", kind: "moshi", text: "もしセミが夏休みを延長したくなったら、誰に相談する？" },
  { id: "moshi2-029", kind: "moshi", text: "もしホタルが懐中電灯を持ち歩いたら、周りの反応は？" },
  { id: "moshi2-030", kind: "moshi", text: "もしクラゲが市民プールに現れたら、監視員に何と言われる？" },
  { id: "moshi2-031", kind: "moshi", text: "もしカニが横歩きをやめたら、理由は？" },
  { id: "moshi2-032", kind: "moshi", text: "もし蚊が献血カーに並んだら、受付で何と言われる？" },
  { id: "moshi2-033", kind: "moshi", text: "もしダンゴムシが丸まるのをやめたら、何があった？" },
  { id: "moshi2-034", kind: "moshi", text: "もしモグラが地上に家を建てたら、こだわりの設備は？" },
  { id: "moshi2-035", kind: "moshi", text: "もしコウモリが普通の向きで寝てみたら、感想は？" },
  { id: "moshi2-036", kind: "moshi", text: "もしメダカが大きな池に引っ越したら、最初の感想は？" },
  { id: "moshi2-037", kind: "moshi", text: "もしフグが怒るのをやめたら、周りはどう思う？" },
  { id: "moshi2-038", kind: "moshi", text: "もしインコが大事な秘密を聞いてしまったら、どうなる？" },
  { id: "moshi2-039", kind: "moshi", text: "もし白鳥が湖を引っ越したら、新しい住所を誰に教える？" },
  { id: "moshi2-040", kind: "moshi", text: "もしツバメが巣の材料を通販で買ったら、何が届く？" },
  { id: "moshi2-041", kind: "moshi", text: "もしライオンが美容院に行ったら、注文は？" },
  { id: "moshi2-042", kind: "moshi", text: "もしトラが猫カフェでバイトしたら、お客さんの反応は？" },
  { id: "moshi2-043", kind: "moshi", text: "もしクマが冬眠をやめたら、冬に何をする？" },
  { id: "moshi2-044", kind: "moshi", text: "もしサルが温泉の受付をしたら、お客さんへの一言は？" },
  { id: "moshi2-045", kind: "moshi", text: "もしハムスターが回し車を卒業したら、次にハマることは？" },
  { id: "moshi2-046", kind: "moshi", text: "もしトンボが眼鏡をかけたら、最初に見たいものは？" },
  { id: "moshi2-047", kind: "moshi", text: "もしウナギが登山を始めたら、困ることは？" },
  { id: "moshi2-048", kind: "moshi", text: "もしマグロが休憩したくなったら、どうやって休む？" },
  { id: "moshi2-049", kind: "moshi", text: "もしエビが背筋を伸ばす体操をしたら、どうなる？" },
  { id: "moshi2-050", kind: "moshi", text: "もしヒトデが再生能力を自慢したら、周りの反応は？" },
  { id: "moshi2-051", kind: "moshi", text: "もし洗濯機が文句を言えたら、洗濯物に何と言う？" },
  { id: "moshi2-052", kind: "moshi", text: "もし掃除機が食いしん坊だったら、吸い込みたいものは？" },
  { id: "moshi2-053", kind: "moshi", text: "もし炊飯器が炊き上がりを自慢したら、何と言う？" },
  { id: "moshi2-054", kind: "moshi", text: "もし電子レンジが温めすぎたら、言い訳は？" },
  { id: "moshi2-055", kind: "moshi", text: "もしドライヤーが風邪をひいたら、症状は？" },
  { id: "moshi2-056", kind: "moshi", text: "もし扇風機が首を振るのをやめたら、理由は？" },
  { id: "moshi2-057", kind: "moshi", text: "もしエアコンが寒がりだったら、設定温度は何度？" },
  { id: "moshi2-058", kind: "moshi", text: "もしテレビが番組に出る側になりたがったら、何に出る？" },
  { id: "moshi2-059", kind: "moshi", text: "もしゲーム機が持ち主の宿題を心配したら、画面に何と出る？" },
  { id: "moshi2-060", kind: "moshi", text: "もし歯ブラシが歯に告白したら、何と言う？" },
  { id: "moshi2-061", kind: "moshi", text: "もしシャンプーが泡立ちを競い合ったら、ライバルは誰？" },
  { id: "moshi2-062", kind: "moshi", text: "もしタオルが洗濯されるのを拒否したら、理由は？" },
  { id: "moshi2-063", kind: "moshi", text: "もしゴミ箱がダイエットを始めたら、入れてもらえなくなるものは？" },
  { id: "moshi2-064", kind: "moshi", text: "もしほうきが空を飛ぶ練習をしたら、最初の失敗は？" },
  { id: "moshi2-065", kind: "moshi", text: "もし枕が毎晩の夢を全部覚えていたら、朝に何と言う？" },
  { id: "moshi2-066", kind: "moshi", text: "もしカーテンが外の景色を見たくなったら、どうする？" },
  { id: "moshi2-067", kind: "moshi", text: "もし椅子が座り心地を自慢したら、何と言う？" },
  { id: "moshi2-068", kind: "moshi", text: "もしドアが開かずの扉になりたがったら、理由は？" },
  { id: "moshi2-069", kind: "moshi", text: "もしポストが手紙に返事を書いたら、内容は？" },
  { id: "moshi2-070", kind: "moshi", text: "もし電球が休みたくなったら、部屋はどうなる？" },
  { id: "moshi2-071", kind: "moshi", text: "もし電池が残量をアピールしたら、何と言う？" },
  { id: "moshi2-072", kind: "moshi", text: "もしハサミがどうしても切りたくないものは、何？" },
  { id: "moshi2-073", kind: "moshi", text: "もし包丁が料理に目覚めたら、作りたい一品は？" },
  { id: "moshi2-074", kind: "moshi", text: "もしフライパンが焦げつきを気にしすぎたら、対策は？" },
  { id: "moshi2-075", kind: "moshi", text: "もしやかんが歌い出したら、どんな歌？" },
  { id: "moshi2-076", kind: "moshi", text: "もし眼鏡が度数を変えたがったら、理由は？" },
  { id: "moshi2-077", kind: "moshi", text: "もし帽子が風に文句を言えたら、何と言う？" },
  { id: "moshi2-078", kind: "moshi", text: "もしスリッパの左右が仲違いしたら、原因は？" },
  { id: "moshi2-079", kind: "moshi", text: "もし鍵が今日は開けたくないと言ったら、理由は？" },
  { id: "moshi2-080", kind: "moshi", text: "もしハンガーが服に飽きたら、何を掛けたがる？" },
  { id: "moshi2-081", kind: "moshi", text: "もしカレンダーが明日の予定を先に教えてくれたら、便利なことは？" },
  { id: "moshi2-082", kind: "moshi", text: "もし体重計が正直すぎたら、乗った人に何と言う？" },
  { id: "moshi2-083", kind: "moshi", text: "もし体温計が測り間違えたら、言い訳は？" },
  { id: "moshi2-084", kind: "moshi", text: "もしプリンターが紙詰まりをおこしたら、本当の理由は？" },
  { id: "moshi2-085", kind: "moshi", text: "もし懐中電灯が暗いところが苦手だったら、どうする？" },
  { id: "moshi2-086", kind: "moshi", text: "もしこたつが夏も居座ったら、家族の反応は？" },
  { id: "moshi2-087", kind: "moshi", text: "もしストーブが夏に活躍したくなったら、何をする？" },
  { id: "moshi2-088", kind: "moshi", text: "もし加湿器が歌を歌ったら、どんな声？" },
  { id: "moshi2-089", kind: "moshi", text: "もし食洗機が手洗いに嫉妬したら、何と言う？" },
  { id: "moshi2-090", kind: "moshi", text: "もしミシンが服をデザインし始めたら、第一号の作品は？" },
  { id: "moshi2-091", kind: "moshi", text: "もし自転車が喋れたら、坂道で何と言う？" },
  { id: "moshi2-092", kind: "moshi", text: "もしバスが遠回りしたくなったら、理由は？" },
  { id: "moshi2-093", kind: "moshi", text: "もし救急車が道を間違えたら、言い訳は？" },
  { id: "moshi2-094", kind: "moshi", text: "もし消防車が水遊びを始めたら、周りの反応は？" },
  { id: "moshi2-095", kind: "moshi", text: "もしパトカーが追いかけるのをやめたら、何があった？" },
  { id: "moshi2-096", kind: "moshi", text: "もし飛行機が高いところが怖くなったら、対策は？" },
  { id: "moshi2-097", kind: "moshi", text: "もしヘリコプターが着陸を失敗したら、言い訳は？" },
  { id: "moshi2-098", kind: "moshi", text: "もし気球が遠くへ行きたくなったら、行き先は？" },
  { id: "moshi2-099", kind: "moshi", text: "もしロケットが打ち上げを延期したくなったら、理由は？" },
  { id: "moshi2-100", kind: "moshi", text: "もし人工衛星が地球を見て驚いたことは、何？" },
  { id: "moshi2-101", kind: "moshi", text: "もし観覧車が目を回したら、お客さんへの一言は？" },
  { id: "moshi2-102", kind: "moshi", text: "もしジェットコースターがゆっくり走りたくなったら、理由は？" },
  { id: "moshi2-103", kind: "moshi", text: "もしメリーゴーラウンドの木馬が走り出したら、行き先は？" },
  { id: "moshi2-104", kind: "moshi", text: "もしドローンが配達をサボったら、どこで休んでいる？" },
  { id: "moshi2-105", kind: "moshi", text: "もし馬車が高速道路を走ったら、周りの車の反応は？" },
  { id: "moshi2-106", kind: "moshi", text: "もし潜水艦が海の底で見つけた意外なものは、何？" },
  { id: "moshi2-107", kind: "moshi", text: "もしヨットが風に文句を言えたら、何と言う？" },
  { id: "moshi2-108", kind: "moshi", text: "もしトラックが長距離運転で眠くなったら、対策は？" },
  { id: "moshi2-109", kind: "moshi", text: "もしバイクがヘルメットに一言言えたら、何と言う？" },
  { id: "moshi2-110", kind: "moshi", text: "もしロープウェイが途中で止まりたくなったら、理由は？" },
  { id: "moshi2-111", kind: "moshi", text: "もし大工がお菓子の家を建てたら、こだわりは？" },
  { id: "moshi2-112", kind: "moshi", text: "もし漁師が金魚すくいに本気で挑んだら、結果は？" },
  { id: "moshi2-113", kind: "moshi", text: "もし農家が野菜と会話できたら、最初に聞くことは？" },
  { id: "moshi2-114", kind: "moshi", text: "もし画家が空の色を描き直せたら、何色にする？" },
  { id: "moshi2-115", kind: "moshi", text: "もし指揮者が交差点で交通整理をしたら、車の動きはどうなる？" },
  { id: "moshi2-116", kind: "moshi", text: "もしマジシャンが種明かしをしたくなったら、最初に明かすのは？" },
  { id: "moshi2-117", kind: "moshi", text: "もしピエロが真顔になったら、お客さんはどうする？" },
  { id: "moshi2-118", kind: "moshi", text: "もし力士がダイエット食品の広告に出たら、キャッチコピーは？" },
  { id: "moshi2-119", kind: "moshi", text: "もしサッカーの審判が笛を忘れたら、代わりに使うものは？" },
  { id: "moshi2-120", kind: "moshi", text: "もし応援団長が静かに応援することになったら、方法は？" },
  { id: "moshi2-121", kind: "moshi", text: "もし駅員がホームで歌い出したら、何の歌？" },
  { id: "moshi2-122", kind: "moshi", text: "もし宇宙飛行士が宇宙で洗濯をしたくなったら、どうする？" },
  { id: "moshi2-123", kind: "moshi", text: "もし発明家が失敗作ばかり作っていたら、最新作は？" },
  { id: "moshi2-124", kind: "moshi", text: "もし獣医が動物の言葉を理解できるようになったら、最初に聞いた文句は？" },
  { id: "moshi2-125", kind: "moshi", text: "もし保育士が園児と本気でかくれんぼしたら、どこに隠れる？" },
  { id: "moshi2-126", kind: "moshi", text: "もしアナウンサーが買い物中も実況してしまったら、何と言う？" },
  { id: "moshi2-127", kind: "moshi", text: "もしカメラマンが決定的瞬間を逃したら、言い訳は？" },
  { id: "moshi2-128", kind: "moshi", text: "もし落語家が噺の続きを忘れたら、どうやってごまかす？" },
  { id: "moshi2-129", kind: "moshi", text: "もし書道家が巨大な筆で一文字書いたら、何の字？" },
  { id: "moshi2-130", kind: "moshi", text: "もし庭師が盆栽と将棋をしたら、どっちが強い？" },
  { id: "moshi2-131", kind: "moshi", text: "もし執事が休日をもらったら、一日何をする？" },
  { id: "moshi2-132", kind: "moshi", text: "もし着ぐるみの中の人が正体を明かしたくなったら、どうする？" },
  { id: "moshi2-133", kind: "moshi", text: "もし日直が学校のルールを1つだけ変えられたら、何を変える？" },
  { id: "moshi2-134", kind: "moshi", text: "もし放送係がお昼の放送でクイズを出したら、問題は？" },
  { id: "moshi2-135", kind: "moshi", text: "もしゆるキャラが本気で走ったら、周りの反応は？" },
  { id: "moshi2-136", kind: "moshi", text: "もし新入社員が初日に社長の椅子に座ってしまったら、何が起きる？" },
  { id: "moshi2-137", kind: "moshi", text: "もし豪華客船の船長が方向音痴だったら、乗客への説明は？" },
  { id: "moshi2-138", kind: "moshi", text: "もし客室乗務員が機内アナウンスでボケたら、乗客の反応は？" },
  { id: "moshi2-139", kind: "moshi", text: "もし翻訳家が動物の鳴き声を翻訳できるようになったら、犬の第一声は？" },
  { id: "moshi2-140", kind: "moshi", text: "もし探偵が事件より先に昼ごはんを解決したら、注文は？" },
  { id: "moshi2-141", kind: "moshi", text: "もし太陽が寝坊したら、朝はどうなる？" },
  { id: "moshi2-142", kind: "moshi", text: "もし月が満ち欠けをサボったら、理由は？" },
  { id: "moshi2-143", kind: "moshi", text: "もし流れ星に願いごとが殺到したら、星の対応は？" },
  { id: "moshi2-144", kind: "moshi", text: "もし雲が形を変えるのに飽きたら、次になりたいものは？" },
  { id: "moshi2-145", kind: "moshi", text: "もし虹が色を1色増やしたら、何色が増える？" },
  { id: "moshi2-146", kind: "moshi", text: "もし雪が真夏に降りたくなったら、天気予報はどうなる？" },
  { id: "moshi2-147", kind: "moshi", text: "もし海が山に憧れたら、最初にすることは？" },
  { id: "moshi2-148", kind: "moshi", text: "もし川が逆向きに流れたくなったら、理由は？" },
  { id: "moshi2-149", kind: "moshi", text: "もし滝が休憩したくなったら、下流はどうなる？" },
  { id: "moshi2-150", kind: "moshi", text: "もし桜が満開の期間を延長したら、花見客の反応は？" },
  { id: "moshi2-151", kind: "moshi", text: "もし向日葵が太陽を見失ったら、どうする？" },
  { id: "moshi2-152", kind: "moshi", text: "もしタンポポの綿毛が旅に出たら、行き先は？" },
  { id: "moshi2-153", kind: "moshi", text: "もし雷が静かに落ちたら、周りの反応は？" },
  { id: "moshi2-154", kind: "moshi", text: "もし風が吹く方向を間違えたら、洗濯物はどうなる？" },
  { id: "moshi2-155", kind: "moshi", text: "もし霧が濃すぎて自分も迷子になったら、どうする？" },
  { id: "moshi2-156", kind: "moshi", text: "もしオーロラが色を変えたら、観光客の一言は？" },
  { id: "moshi2-157", kind: "moshi", text: "もし氷山が南へ旅したら、途中で驚くことは？" },
  { id: "moshi2-158", kind: "moshi", text: "もし砂漠に雨が降ったら、サボテンの反応は？" },
  { id: "moshi2-159", kind: "moshi", text: "もし火山が大きなあくびをしたら、山の動物たちはどうする？" },
  { id: "moshi2-160", kind: "moshi", text: "もし温泉が混みすぎて文句を言えたら、何と言う？" },
  { id: "moshi2-161", kind: "moshi", text: "もし影が持ち主から独立したら、最初に行きたい場所は？" },
  { id: "moshi2-162", kind: "moshi", text: "もし重力が半分になったら、体育の授業はどうなる？" },
  { id: "moshi2-163", kind: "moshi", text: "もし磁石がどうしてもくっつきたくない相手は、誰？" },
  { id: "moshi2-164", kind: "moshi", text: "もししゃぼん玉が割れないまま飛び続けたら、どこまで行く？" },
  { id: "moshi2-165", kind: "moshi", text: "もし風鈴が冬に鳴ったら、何を訴えている？" },
  { id: "moshi2-166", kind: "moshi", text: "もし打ち上げ花火が途中で止まってしまったら、観客の反応は？" },
  { id: "moshi2-167", kind: "moshi", text: "もし凧が空で迷子になったら、どうやって帰る？" },
  { id: "moshi2-168", kind: "moshi", text: "もし水たまりが鏡の代わりに使われたら、感想は？" },
  { id: "moshi2-169", kind: "moshi", text: "もし案山子が休みを取ったら、畑はどうなる？" },
  { id: "moshi2-170", kind: "moshi", text: "もしきのこに傘を貸してと言われたら、答えは？" },
  { id: "moshi2-171", kind: "moshi", text: "もし竹が伸びすぎて困ったら、誰に相談する？" },
  { id: "moshi2-172", kind: "moshi", text: "もし落ち葉が掃除される前に一言言えたら、何と言う？" },
  { id: "moshi2-173", kind: "moshi", text: "もし紅葉が色を間違えて青くなったら、観光客の反応は？" },
  { id: "moshi2-174", kind: "moshi", text: "もし月曜日が喋れたら、みんなに何と言う？" },
  { id: "moshi2-175", kind: "moshi", text: "もし祝日が増えすぎたら、カレンダーの悲鳴は？" },
  { id: "naming2-001", kind: "naming", text: "眠らない街の24時間コンビニの名前は？" },
  { id: "naming2-002", kind: "naming", text: "犬の散歩を代行してくれるサービスの名前は？" },
  { id: "naming2-003", kind: "naming", text: "絶対に二度寝できないベッドの商品名は？" },
  { id: "naming2-004", kind: "naming", text: "辛すぎて泣けるカレー屋の店名は？" },
  { id: "naming2-005", kind: "naming", text: "お年寄りが通うスマホ教室の名前は？" },
  { id: "naming2-006", kind: "naming", text: "幽霊も泊まれるホテルの名前は？" },
  { id: "naming2-007", kind: "naming", text: "喋る冷蔵庫につける愛称は？" },
  { id: "naming2-008", kind: "naming", text: "子どもが野菜をパクパク食べる魔法のふりかけの名前は？" },
  { id: "naming2-009", kind: "naming", text: "髪が10秒で乾くドライヤーの商品名は？" },
  { id: "naming2-010", kind: "naming", text: "告白する人を応援する花屋さんの名前は？" },
  { id: "naming2-011", kind: "naming", text: "ダジャレだけを流すラジオ番組のタイトルは？" },
  { id: "naming2-012", kind: "naming", text: "猫専用の温泉旅館の名前は？" },
  { id: "naming2-013", kind: "naming", text: "忘年会の幹事を代行するサービスの名前は？" },
  { id: "naming2-014", kind: "naming", text: "使うと勉強が楽しくなるペンの名前は？" },
  { id: "naming2-015", kind: "naming", text: "お父さんのいびきを止める枕の商品名は？" },
  { id: "naming2-016", kind: "naming", text: "雨の日も濡れない自転車の名前は？" },
  { id: "naming2-017", kind: "naming", text: "力持ちの引っ越しロボットの名前は？" },
  { id: "naming2-018", kind: "naming", text: "新鮮すぎて魚が逃げ出す寿司屋の名前は？" },
  { id: "naming2-019", kind: "naming", text: "お化けが働くお化け屋敷の名前は？" },
  { id: "naming2-020", kind: "naming", text: "観たら必ず泣ける映画専門の映画館の名前は？" },
  { id: "naming2-021", kind: "naming", text: "お菓子の詰め放題専門店の名前は？" },
  { id: "naming2-022", kind: "naming", text: "おじいちゃんおばあちゃんが集まるゲームセンターの名前は？" },
  { id: "naming2-023", kind: "naming", text: "料理が苦手でも失敗しない鍋の商品名は？" },
  { id: "naming2-024", kind: "naming", text: "植物の気持ちが分かるアプリの名前は？" },
  { id: "naming2-025", kind: "naming", text: "電車で座れる確率を教えてくれるアプリの名前は？" },
  { id: "naming2-026", kind: "naming", text: "サンタクロースが夏に働くお店の名前は？" },
  { id: "naming2-027", kind: "naming", text: "ペンギンが案内する南極ツアーの名前は？" },
  { id: "naming2-028", kind: "naming", text: "100歳のおばあちゃんが焼くパン屋さんの名前は？" },
  { id: "naming2-029", kind: "naming", text: "ドラゴンが焼く焼肉屋の店名は？" },
  { id: "naming2-030", kind: "naming", text: "侍が髪を切ってくれる理容室の名前は？" },
  { id: "naming2-031", kind: "naming", text: "魔法の食堂で一番人気のメニューの名前は？" },
  { id: "naming2-032", kind: "naming", text: "一日中朝ごはんが食べられる食堂の名前は？" },
  { id: "naming2-033", kind: "naming", text: "お風呂で歌いたくなるシャンプーの名前は？" },
  { id: "naming2-034", kind: "naming", text: "食べても太らないチョコレートの名前は？" },
  { id: "naming2-035", kind: "naming", text: "魚の言葉が分かる水中メガネの名前は？" },
  { id: "naming2-036", kind: "naming", text: "お年寄りでも迷わないテレビリモコンの名前は？" },
  { id: "naming2-037", kind: "naming", text: "深夜に見ると痩せたくなるテレビ番組のタイトルは？" },
  { id: "naming2-038", kind: "naming", text: "失恋した人を励ますラジオ番組のタイトルは？" },
  { id: "naming2-039", kind: "naming", text: "雪国で大活躍の暖かいブーツの商品名は？" },
  { id: "naming2-040", kind: "naming", text: "一人暮らしにぴったりの小さな洗濯機の名前は？" },
  { id: "naming2-041", kind: "naming", text: "幽霊が見えるようになるメガネの商品名は？" },
  { id: "naming2-042", kind: "naming", text: "子どもが進んで歯磨きしたくなる歯ブラシの名前は？" },
  { id: "naming2-043", kind: "naming", text: "雨の日だけ走る特別タクシーの名前は？" },
  { id: "naming2-044", kind: "naming", text: "実家の味を届けてくれる宅配サービスの名前は？" },
  { id: "naming2-045", kind: "naming", text: "世界一静かな図書館カフェの名前は？" },
  { id: "naming2-046", kind: "naming", text: "筋トレを毎日続けてくれる腕時計型コーチの名前は？" },
  { id: "naming2-047", kind: "naming", text: "お菓子作り専門の動画チャンネルの名前は？" },
  { id: "naming2-048", kind: "naming", text: "ペットの似顔絵を描いてくれるサービスの名前は？" },
  { id: "naming2-049", kind: "naming", text: "お年寄りを見守る優しいロボットの名前は？" },
  { id: "naming2-050", kind: "naming", text: "飛行機が苦手な人専門の旅行会社の名前は？" },
  { id: "naming2-051", kind: "naming", text: "笑顔になれる歯医者さんの名前は？" },
  { id: "naming2-052", kind: "naming", text: "毎日メニューが変わる定食屋さんの名前は？" },
  { id: "naming2-053", kind: "naming", text: "お風呂掃除が楽しくなるブラシの名前は？" },
  { id: "naming2-054", kind: "naming", text: "寝相が悪い人のためのパジャマの名前は？" },
  { id: "naming2-055", kind: "naming", text: "子どもが一人で眠れるぬいぐるみの名前は？" },
  { id: "naming2-056", kind: "naming", text: "おじいちゃんの自慢話を聞いてくれるサービスの名前は？" },
  { id: "naming2-057", kind: "naming", text: "雨上がりの景色を撮る写真館の名前は？" },
  { id: "naming2-058", kind: "naming", text: "猫背を直してくれる椅子の商品名は？" },
  { id: "naming2-059", kind: "naming", text: "お弁当だけを売るキッチンカーの名前は？" },
  { id: "naming2-060", kind: "naming", text: "冬でも暖かい犬の服のブランド名は？" },
  { id: "naming2-061", kind: "naming", text: "お年寄りが通うダンス教室の名前は？" },
  { id: "naming2-062", kind: "naming", text: "海の見える美容院の名前は？" },
  { id: "naming2-063", kind: "naming", text: "食べると幸せな気持ちになるプリンの名前は？" },
  { id: "naming2-064", kind: "naming", text: "みんなで踊れる新しいラジオ体操の名前は？" },
  { id: "naming2-065", kind: "naming", text: "お父さんの日曜大工セットの名前は？" },
  { id: "naming2-066", kind: "naming", text: "テストで満点が取れそうな消しゴムの名前は？" },
  { id: "naming2-067", kind: "naming", text: "お化けも怖がる防犯ブザーの名前は？" },
  { id: "naming2-068", kind: "naming", text: "一瞬で部屋が片付く収納ボックスの名前は？" },
  { id: "naming2-069", kind: "naming", text: "お月見の日にだけ開く団子屋さんの名前は？" },
  { id: "naming2-070", kind: "naming", text: "赤ちゃんがすぐ眠る子守歌スピーカーの名前は？" },
  { id: "excuse2-001", kind: "excuse", text: "上司への愚痴メールを、うっかり本人に送ってしまった言い訳は？" },
  { id: "excuse2-002", kind: "excuse", text: "オンライン会議でミュートを忘れて独り言を全部聞かれた言い訳は？" },
  { id: "excuse2-003", kind: "excuse", text: "服を裏表に着たまま一日過ごしてしまった言い訳は？" },
  { id: "excuse2-004", kind: "excuse", text: "左右で違う靴を履いて出かけてしまった言い訳は？" },
  { id: "excuse2-005", kind: "excuse", text: "電車で寝過ごして終点まで行ってしまった言い訳は？" },
  { id: "excuse2-006", kind: "excuse", text: "買い物メモを持っていたのに、肝心なものを買い忘れた言い訳は？" },
  { id: "excuse2-007", kind: "excuse", text: "歯医者の予約をすっかり忘れていた言い訳は？" },
  { id: "excuse2-008", kind: "excuse", text: "干した洗濯物が風で全部飛んでいってしまった言い訳は？" },
  { id: "excuse2-009", kind: "excuse", text: "スマホの充電が切れて、一日連絡がつかなかった言い訳は？" },
  { id: "excuse2-010", kind: "excuse", text: "料理を真っ黒に焦がしてしまった言い訳は？" },
  { id: "excuse2-011", kind: "excuse", text: "味噌汁に塩と砂糖を入れ間違えた言い訳は？" },
  { id: "excuse2-012", kind: "excuse", text: "ゴミの日を間違えて出しそびれた言い訳は？" },
  { id: "excuse2-013", kind: "excuse", text: "図書館の本を返すのが1か月遅れてしまった言い訳は？" },
  { id: "excuse2-014", kind: "excuse", text: "自転車の鍵をどこにしまったか分からなくなった言い訳は？" },
  { id: "excuse2-015", kind: "excuse", text: "授業中にお腹が大きく鳴ってしまった言い訳は？" },
  { id: "excuse2-016", kind: "excuse", text: "体育の授業を仮病でサボったのがバレた言い訳は？" },
  { id: "excuse2-017", kind: "excuse", text: "給食の牛乳をこぼしてしまった言い訳は？" },
  { id: "excuse2-018", kind: "excuse", text: "携帯電話を家に忘れて一日過ごしてしまった言い訳は？" },
  { id: "excuse2-019", kind: "excuse", text: "買ったばかりの白いシャツにカレーをこぼした言い訳は？" },
  { id: "excuse2-020", kind: "excuse", text: "結婚記念日を忘れていたときの言い訳は？" },
  { id: "excuse2-021", kind: "excuse", text: "車の中に鍵を閉じ込めてしまった言い訳は？" },
  { id: "excuse2-022", kind: "excuse", text: "高速道路で降りる出口を間違えた言い訳は？" },
  { id: "excuse2-023", kind: "excuse", text: "レストランの予約を別の店にしてしまった言い訳は？" },
  { id: "excuse2-024", kind: "excuse", text: "友達の結婚式の日付を間違えてしまった言い訳は？" },
  { id: "excuse2-025", kind: "excuse", text: "ホワイトデーのお返しを用意し忘れた言い訳は？" },
  { id: "excuse2-026", kind: "excuse", text: "メガネを落として踏んでしまった言い訳は？" },
  { id: "excuse2-027", kind: "excuse", text: "パソコンにコーヒーをこぼしてしまった言い訳は？" },
  { id: "excuse2-028", kind: "excuse", text: "大事なファイルを間違えて消してしまった言い訳は？" },
  { id: "excuse2-029", kind: "excuse", text: "資料を印刷しようとしたらインクが切れていた言い訳は？" },
  { id: "excuse2-030", kind: "excuse", text: "シャツがシワシワのまま出社してしまった言い訳は？" },
  { id: "excuse2-031", kind: "excuse", text: "靴下が左右バラバラだった言い訳は？" },
  { id: "excuse2-032", kind: "excuse", text: "ズボンのチャックが開いたまま会議に出てしまった言い訳は？" },
  { id: "excuse2-033", kind: "excuse", text: "すごい寝ぐせのまま出かけてしまった言い訳は？" },
  { id: "excuse2-034", kind: "excuse", text: "オンライン会議にパジャマで参加してしまった言い訳は？" },
  { id: "excuse2-035", kind: "excuse", text: "会議に違う資料を持ってきてしまった言い訳は？" },
  { id: "excuse2-036", kind: "excuse", text: "上司の名前を間違えて呼んでしまった言い訳は？" },
  { id: "excuse2-037", kind: "excuse", text: "大事な電話に折り返すのを忘れた言い訳は？" },
  { id: "excuse2-038", kind: "excuse", text: "エレベーターで降りる階を間違えて知らないフロアに行った言い訳は？" },
  { id: "excuse2-039", kind: "excuse", text: "タクシーで行き先を逆方向に伝えてしまった言い訳は？" },
  { id: "excuse2-040", kind: "excuse", text: "同じ調味料を二つ買ってしまった言い訳は？" },
  { id: "excuse2-041", kind: "excuse", text: "賞味期限切れの牛乳を家族に出してしまった言い訳は？" },
  { id: "excuse2-042", kind: "excuse", text: "観葉植物に水をあげ忘れて枯らしてしまった言い訳は？" },
  { id: "excuse2-043", kind: "excuse", text: "金魚に餌をあげすぎてしまった言い訳は？" },
  { id: "excuse2-044", kind: "excuse", text: "犬の散歩をサボったのがバレた言い訳は？" },
  { id: "excuse2-045", kind: "excuse", text: "お風呂のお湯をためすぎて溢れさせてしまった言い訳は？" },
  { id: "excuse2-046", kind: "excuse", text: "家の鍵をかけ忘れて出かけてしまった言い訳は？" },
  { id: "excuse2-047", kind: "excuse", text: "エアコンをつけっぱなしで旅行に出てしまった言い訳は？" },
  { id: "excuse2-048", kind: "excuse", text: "雨の日に窓を開けたまま出かけて部屋を濡らした言い訳は？" },
  { id: "excuse2-049", kind: "excuse", text: "歯磨き粉と間違えて洗顔料で歯を磨いてしまった言い訳は？" },
  { id: "excuse2-050", kind: "excuse", text: "大事な書類をうっかりシュレッダーにかけてしまった言い訳は？" },
  { id: "other2-001", kind: "other", text: "洗濯機の中から出てきた、家族全員が心当たりのないものは？" },
  { id: "other2-002", kind: "other", text: "実家の押し入れの奥から出てきた意外なものは？" },
  { id: "other2-003", kind: "other", text: "お父さんの日記帳、最初のページに書いてあった一文は？" },
  { id: "other2-004", kind: "other", text: "引っ越しのダンボール、最後まで開けなかった箱の中身は？" },
  { id: "other2-005", kind: "other", text: "ハムスターが頬袋から出した意外なものは？" },
  { id: "other2-006", kind: "other", text: "朝、玄関のドアに挟まっていた謎のチラシの内容は？" },
  { id: "other2-007", kind: "other", text: "テストの答案用紙、名前欄に書いてあった意外な名前は？" },
  { id: "other2-008", kind: "other", text: "給食当番が白衣のポケットに入れていたものは？" },
  { id: "other2-009", kind: "other", text: "図書室で借りた本の間に挟まっていたものは？" },
  { id: "other2-010", kind: "other", text: "体育の授業、準備運動で先生が始めた意外な動きは？" },
  { id: "other2-011", kind: "other", text: "文化祭でクラスに決まった前代未聞の出し物は？" },
  { id: "other2-012", kind: "other", text: "修学旅行の夜、みんなが一つの部屋に集まった理由は？" },
  { id: "other2-013", kind: "other", text: "卒業文集の「将来の夢」に書かれた意外な夢は？" },
  { id: "other2-014", kind: "other", text: "下駄箱に入っていた謎のメモの内容は？" },
  { id: "other2-015", kind: "other", text: "夏休みの自由研究で大賞を取った研究テーマは？" },
  { id: "other2-016", kind: "other", text: "家族旅行の写真の中で、1枚だけ全員が写っていない理由は？" },
  { id: "other2-017", kind: "other", text: "新入社員が初出勤に持ってきた意外なアイテムは？" },
  { id: "other2-018", kind: "other", text: "商談中に相手のカバンから出てきたものは？" },
  { id: "other2-019", kind: "other", text: "残業中のオフィス、誰もいないはずなのに聞こえた音の正体は？" },
  { id: "other2-020", kind: "other", text: "社員旅行のバスガイドさんが言った衝撃の一言は？" },
  { id: "other2-021", kind: "other", text: "転職の面接で明かされた、前の会社を辞めた本当の理由は？" },
  { id: "other2-022", kind: "other", text: "上司のデスクに置いてあった意外な置物は？" },
  { id: "other2-023", kind: "other", text: "始発の電車で運転士さんがつぶやいた一言は？" },
  { id: "other2-024", kind: "other", text: "届いた宛名のない荷物、中身は？" },
  { id: "other2-025", kind: "other", text: "駅の忘れ物センターに届いた一番大きなものは？" },
  { id: "other2-026", kind: "other", text: "自転車のかごに入っていた、買った覚えのないものは？" },
  { id: "other2-027", kind: "other", text: "フェリーの甲板で船長が見た意外な光景は？" },
  { id: "other2-028", kind: "other", text: "キャンプ場の夜、テントの外で聞こえた音の正体は？" },
  { id: "other2-029", kind: "other", text: "ドライブ中のサービスエリアで起きた小さな事件は？" },
  { id: "other2-030", kind: "other", text: "気球に乗った人が地上に向かって叫んだ一言は？" },
  { id: "other2-031", kind: "other", text: "駅前の銅像が夜中にだけ変えるポーズは？" },
  { id: "other2-032", kind: "other", text: "商店街のアーケードに新しく付いた意外な設備は？" },
  { id: "other2-033", kind: "other", text: "パンダが動物園で一番人気になった意外な特技は？" },
  { id: "other2-034", kind: "other", text: "ペンギンが南極で始めた新しい趣味は？" },
  { id: "other2-035", kind: "other", text: "ハトが公園で人を集めていた理由は？" },
  { id: "other2-036", kind: "other", text: "猫が段ボール箱を絶対に譲らない理由は？" },
  { id: "other2-037", kind: "other", text: "犬が散歩中に急に走り出した先にあったものは？" },
  { id: "other2-038", kind: "other", text: "カラスの巣から見つかった意外な宝物は？" },
  { id: "other2-039", kind: "other", text: "亀がマラソン大会に出場した理由は？" },
  { id: "other2-040", kind: "other", text: "フクロウが夜勤を辞めた理由は？" },
  { id: "other2-041", kind: "other", text: "サルが温泉で覚えた意外なマナーは？" },
  { id: "other2-042", kind: "other", text: "キリンの首が長くて得した意外なことは？" },
  { id: "other2-043", kind: "other", text: "ゾウが怖がっている意外なものは？" },
  { id: "other2-044", kind: "other", text: "ペットのインコが覚えた最初の言葉は？" },
  { id: "other2-045", kind: "other", text: "ミツバチの女王様が下した意外な命令は？" },
  { id: "other2-046", kind: "other", text: "タコが8本の足で同時にやっている意外なことは？" },
  { id: "other2-047", kind: "other", text: "クマが冬眠前に最後に食べたものは？" },
  { id: "other2-048", kind: "other", text: "カメレオンが化け損ねた意外な色は？" },
  { id: "other2-049", kind: "other", text: "ラーメン屋の大将が隠している秘密の調味料は？" },
  { id: "other2-050", kind: "other", text: "回転寿司のレーンに流れてきた意外なものは？" },
  { id: "other2-051", kind: "other", text: "お弁当箱を開けたら入っていた意外なおかずは？" },
  { id: "other2-052", kind: "other", text: "高級レストランで一番安いメニューは？" },
  { id: "other2-053", kind: "other", text: "焼肉の最後の一切れ、平和に決着がついた方法は？" },
  { id: "other2-054", kind: "other", text: "かき氷の新味で意外と売れたフレーバーは？" },
  { id: "other2-055", kind: "other", text: "たこ焼きの中に入っていた意外な具は？" },
  { id: "other2-056", kind: "other", text: "商店街の福引きで特賞を当てた人の反応は？" },
  { id: "other2-057", kind: "other", text: "パン屋さんが毎朝一番に焼く意外なパンは？" },
  { id: "other2-058", kind: "other", text: "喫茶店のマスターが常連にだけ出す裏メニューは？" },
  { id: "other2-059", kind: "other", text: "屋台のおでん屋で起きた小さな奇跡は？" },
  { id: "other2-060", kind: "other", text: "スーパーの特売で一番早く売り切れた意外な商品は？" },
  { id: "other2-061", kind: "other", text: "料理番組で起きた放送事故級のハプニングは？" },
  { id: "other2-062", kind: "other", text: "駄菓子屋のおばちゃんが子どもに教えた裏ワザは？" },
  { id: "other2-063", kind: "other", text: "魚屋さんが一番売りたがらない魚は？" },
  { id: "other2-064", kind: "other", text: "八百屋の大将が野菜に付けた意外なあだ名は？" },
  { id: "other2-065", kind: "other", text: "野球の試合、9回裏に起きた前代未聞の出来事は？" },
  { id: "other2-066", kind: "other", text: "サッカーのPK戦でキーパーが取った意外な作戦は？" },
  { id: "other2-067", kind: "other", text: "カラオケ大会の優勝者が選んだ意外な曲は？" },
  { id: "other2-068", kind: "other", text: "映画の撮影現場で監督が一番驚いたアドリブは？" },
  { id: "other2-069", kind: "other", text: "落語家が舞台裏でやっている意外な準備は？" },
  { id: "other2-070", kind: "other", text: "マジシャンの帽子から出てきた予定外のものは？" },
  { id: "other2-071", kind: "other", text: "サーカスの団長が一番苦労していることは？" },
  { id: "other2-072", kind: "other", text: "プロレスラーの意外な弱点は？" },
  { id: "other2-073", kind: "other", text: "将棋の対局中、長考の末に出た意外な一手は？" },
  { id: "other2-074", kind: "other", text: "オーケストラの演奏中に起きたハプニングは？" },
  { id: "other2-075", kind: "other", text: "相撲の土俵際で起きた珍しい出来事は？" },
  { id: "other2-076", kind: "other", text: "マラソン大会で最後尾のランナーが沿道を沸かせた理由は？" },
  { id: "other2-077", kind: "other", text: "テニスの試合で審判が思わず笑った出来事は？" },
  { id: "other2-078", kind: "other", text: "スケートリンクで一番目立っていた意外な人物は？" },
  { id: "other2-079", kind: "other", text: "ボウリング場で起きた奇跡のストライクの裏側は？" },
  { id: "other2-080", kind: "other", text: "運動会の借り物競争で出された一番困るお題は？" },
  { id: "other2-081", kind: "other", text: "魔法使いの弟子が最初に覚えた呪文は？" },
  { id: "other2-082", kind: "other", text: "勇者が魔王の城の前でやっていた意外な準備は？" },
  { id: "other2-083", kind: "other", text: "河童が川で人間にお願いしたことは？" },
  { id: "other2-084", kind: "other", text: "天狗が山で開いたお店で売っているものは？" },
  { id: "other2-085", kind: "other", text: "桃太郎が犬・猿・キジ以外に連れて行った仲間は？" },
  { id: "other2-086", kind: "other", text: "かぐや姫が月に帰る前、地球に残していったものは？" },
  { id: "other2-087", kind: "other", text: "浦島太郎が玉手箱を開ける前にやったことは？" },
  { id: "other2-088", kind: "other", text: "鬼が豆を投げられて一番ショックだった理由は？" },
  { id: "other2-089", kind: "other", text: "妖精が人間にだけ見せた秘密の場所は？" },
  { id: "other2-090", kind: "other", text: "人魚が海の底で集めているコレクションは？" },
  { id: "other2-091", kind: "other", text: "雪女が夏の間だけやっているアルバイトは？" },
  { id: "other2-092", kind: "other", text: "サンタのトナカイがストライキをした理由は？" },
  { id: "other2-093", kind: "other", text: "魔法のじゅうたんが渋滞に巻き込まれた理由は？" },
  { id: "other2-094", kind: "other", text: "ドラゴンの宝物庫で一番価値が低かったものは？" },
  { id: "other2-095", kind: "other", text: "狼が子ヤギの家を訪ねた本当の理由は？" },
  { id: "other2-096", kind: "other", text: "空飛ぶほうきが故障した原因は？" },
  { id: "other2-097", kind: "other", text: "未来の傘に付いた便利すぎる機能は？" },
  { id: "other2-098", kind: "other", text: "100年後の教科書に載っている今の時代の説明は？" },
  { id: "other2-099", kind: "other", text: "ロボット掃除機が一番苦手な場所は？" },
  { id: "other2-100", kind: "other", text: "自動運転の車が目的地の前に寄り道した場所は？" },
  { id: "other2-101", kind: "other", text: "未来のオリンピックで新しく追加された競技は？" },
  { id: "other2-102", kind: "other", text: "スマホの次に発明された、みんなが驚いた道具は？" },
  { id: "other2-103", kind: "other", text: "タイムカプセルを掘り起こしたら一番上に入っていたものは？" },
  { id: "other2-104", kind: "other", text: "月面旅行のお土産で一番人気だったものは？" },
  { id: "other2-105", kind: "other", text: "海底都市で一番人気の交通手段は？" },
  { id: "other2-106", kind: "other", text: "AIロボットが初めて作った料理は？" },
  { id: "other2-107", kind: "other", text: "飛行機の機内アナウンスで乗客が拍手した理由は？" },
  { id: "other2-108", kind: "other", text: "タクシーの運転手さんが遠回りをした意外な理由は？" },
  { id: "other2-109", kind: "other", text: "新幹線の車内販売で一番売れた意外な商品は？" },
  { id: "other2-110", kind: "other", text: "ホテルのルームサービスで届いた意外なものは？" },
  { id: "other2-111", kind: "other", text: "温泉旅館の女将が教えてくれた秘密の場所は？" },
  { id: "other2-112", kind: "other", text: "無人島に一つだけ持っていける意外なアイテムは？" },
  { id: "other2-113", kind: "other", text: "厳しい体育教師が家でやっている意外な趣味は？" },
  { id: "other2-114", kind: "other", text: "世界一忙しい社長が毎日欠かさない意外なことは？" },
  { id: "other2-115", kind: "other", text: "ベテラン大工さんが一番大切にしている意外な道具は？" },
  { id: "other2-116", kind: "other", text: "有名シェフが家で作る一番簡単な料理は？" },
  { id: "other2-117", kind: "other", text: "100歳のおばあちゃんが毎日続けている意外な習慣は？" },
  { id: "other2-118", kind: "other", text: "力士が断髪式で見せた意外な一面は？" },
  { id: "other2-119", kind: "other", text: "忍者の里の子どもたちが学校で習う意外な科目は？" },
  { id: "other2-120", kind: "other", text: "海賊船の料理長が作る一番人気のメニューは？" },
  { id: "other2-121", kind: "other", text: "王様が唯一自分でやる意外な家事は？" },
  { id: "other2-122", kind: "other", text: "図書館の司書さんが思わず声を出してしまった理由は？" },
  { id: "other2-123", kind: "other", text: "美容院でお客さんが言った衝撃の一言は？" },
  { id: "other2-124", kind: "other", text: "病院の待合室で子どもが叫んだ一言は？" },
  { id: "other2-125", kind: "other", text: "写真撮影でカメラマンがかけた意外な掛け声は？" },
  { id: "other2-126", kind: "other", text: "初詣のおみくじに書いてあった意外なアドバイスは？" },
  { id: "other2-127", kind: "other", text: "誕生日ケーキのろうそくを吹く前に言った願いごとは？" },
  { id: "other2-128", kind: "other", text: "初売りの福袋に入っていた一番謎なものは？" },
  { id: "photo2-001", kind: "photo", text: "写真で一言：スーツケースを持ったハムスター、これからどこ行くの？", image: "photo2-001", imageDesc: "小さなスーツケースを持って立つハムスターの写真" },
  { id: "photo2-002", kind: "photo", text: "写真で一言：美容室でドライヤー中の犬、なんて言ってる？", image: "photo2-002", imageDesc: "ペットサロンでドライヤーの風に毛をなびかせる白い犬の写真" },
  { id: "photo2-003", kind: "photo", text: "写真で一言：将棋で考え込む猫、なんて言ってる？", image: "photo2-003", imageDesc: "将棋盤の前で駒に前足をかけて考え込む猫の写真" },
  { id: "photo2-004", kind: "photo", text: "写真で一言：歯医者で口を開けるウサギ、なんて言ってる？", image: "photo2-004", imageDesc: "歯医者の診察台で口を大きく開けるウサギの写真" },
  { id: "photo2-005", kind: "photo", text: "写真で一言：巨大ソフトクリームを前にしたパンダ、なんて言ってる？", image: "photo2-005", imageDesc: "巨大なソフトクリームの前に座って見つめるパンダの写真" },
  { id: "photo2-006", kind: "photo", text: "写真で一言：温泉で極楽そうなカピバラ、なんて言ってる？", image: "photo2-006", imageDesc: "露天風呂で頭にタオルを乗せて浸かるカピバラの写真" },
  { id: "photo2-007", kind: "photo", text: "写真で一言：運転席でキメてる犬、これからどこ行くの？", image: "photo2-007", imageDesc: "車の運転席でハンドルに前足を置く柴犬の写真" },
  { id: "photo2-008", kind: "photo", text: "写真で一言：眼鏡をかけて新聞を読む猫、なんて言ってる？", image: "photo2-008", imageDesc: "丸眼鏡をかけて新聞の上に座る灰色の猫の写真" },
  { id: "photo2-009", kind: "photo", text: "写真で一言：エレベーターにネクタイを挟まれたこの人、なんて言ってる？", image: "photo2-009", imageDesc: "エレベーターのドアにネクタイを挟まれて驚くサラリーマンの写真" },
  { id: "photo2-010", kind: "photo", text: "写真で一言：自販機の前で小銭を全部落としたこの人、なんて言ってる？", image: "photo2-010", imageDesc: "自販機の前で大量の小銭を落としてしゃがみ込む女性の写真" },
  { id: "photo2-011", kind: "photo", text: "写真で一言：満員電車で巨大クマを抱えるこの人、なんて言ってる？", image: "photo2-011", imageDesc: "満員電車で巨大なテディベアを抱える若い男性の写真" },
  { id: "photo2-012", kind: "photo", text: "写真で一言：アヒルのおもちゃだらけのお風呂、この人なんて言ってる？", image: "photo2-012", imageDesc: "アヒルのおもちゃでいっぱいの湯船に真顔で浸かる男性の写真" },
  { id: "photo2-013", kind: "photo", text: "写真で一言：巨大な水たまりの前で固まるこの人、なんて言ってる？", image: "photo2-013", imageDesc: "歩道を覆う大きな水たまりの前で立ち尽くすサラリーマンの写真" },
  { id: "photo2-014", kind: "photo", text: "写真で一言：観覧車の頂上で固まるこの人、なんて言ってる？", image: "photo2-014", imageDesc: "観覧車の頂上で手すりにしがみついて目を閉じる女性の写真" },
  { id: "photo2-015", kind: "photo", text: "写真で一言：寝癖が爆発してるこの人、鏡を見て一言は？", image: "photo2-015", imageDesc: "洗面所の鏡の前で爆発した寝癖に驚く男性の写真" },
  { id: "photo2-016", kind: "photo", text: "写真で一言：引っ越しのダンボールに囲まれたこの人、なんて言ってる？", image: "photo2-016", imageDesc: "ダンボールの山に囲まれ、頭に小箱を乗せて座り込む女性の写真" },
  { id: "photo2-017", kind: "photo", text: "写真で一言：ベンチに整列するハトたち、何を待ってる？", image: "photo2-017", imageDesc: "公園のベンチの背もたれに一列に並ぶハトの写真" },
  { id: "photo2-018", kind: "photo", text: "写真で一言：横断歩道を渡るカルガモ親子、待ってる車に一言は？", image: "photo2-018", imageDesc: "横断歩道を一列で渡るカルガモの親子と、止まって待つ車の写真" },
  { id: "photo2-019", kind: "photo", text: "写真で一言：銅像の頭に止まったハト、なんて言ってる？", image: "photo2-019", imageDesc: "銅像の頭の上に胸を張って止まるハトの写真" },
  { id: "photo2-020", kind: "photo", text: "写真で一言：春の日差しで溶けかけてる雪だるま、なんて言ってる？", image: "photo2-020", imageDesc: "春の公園で溶けて傾いている、赤いマフラーの雪だるまの写真" },
  { id: "photo2-021", kind: "photo", text: "写真で一言：金魚鉢からこっちを見る金魚、なんて言ってる？", image: "photo2-021", imageDesc: "金魚鉢のガラスに顔を寄せてこちらを凝視する金魚の写真" },
  { id: "photo2-022", kind: "photo", text: "写真で一言：ポストの上でドヤ顔のカラス、なんて言ってる？", image: "photo2-022", imageDesc: "赤い郵便ポストの上で瓶の蓋をくわえたカラスの写真" },
  { id: "photo2-023", kind: "photo", text: "写真で一言：鳥と仲良しのかかし、なんて言ってる？", image: "photo2-023", imageDesc: "田んぼで腕や帽子に小鳥が止まっているかかしの写真" },
  { id: "photo2-024", kind: "photo", text: "写真で一言：大あくびのカバ、なんて言ってる？", image: "photo2-024", imageDesc: "動物園のプールで大きな口を開けてあくびするカバの写真" },
  { id: "photo2-025", kind: "photo", text: "写真で一言：みんなと違う方を向いてるフラミンゴ、なんて言ってる？", image: "photo2-025", imageDesc: "群れの中で1羽だけ違う方を向いているフラミンゴの写真" },
  { id: "photo2-026", kind: "photo", text: "写真で一言：頬袋パンパンのリス、なんて言ってる？", image: "photo2-026", imageDesc: "頬袋を膨らませ、ドングリに囲まれてこちらを見るリスの写真" },
  { id: "photo2-027", kind: "photo", text: "写真で一言：スイカを警戒する子猫、なんて言ってる？", image: "photo2-027", imageDesc: "キッチンの床で大きなスイカにそっと前足を伸ばす子猫の写真" },
  { id: "photo2-028", kind: "photo", text: "写真で一言：前髪で目が隠れたアルパカ、なんて言ってる？", image: "photo2-028", imageDesc: "牧場で前髪の毛が目を覆っているアルパカの写真" },
  { id: "photo2-029", kind: "photo", text: "写真で一言：葉っぱの傘をさすカエル、なんて言ってる？", image: "photo2-029", imageDesc: "雨の中で葉っぱを傘のように持つカエルの写真" },
  { id: "photo2-030", kind: "photo", text: "写真で一言：見張り中のミーアキャット、なんて言ってる？", image: "photo2-030", imageDesc: "岩の上で直立して見張りをし、後ろで仲間が寝転がるミーアキャットの写真" },
  { id: "photo3-001", kind: "photo", text: "写真で一言：キーボードの上で寝落ちした猫、寝言で一言は？", image: "photo3-001", imageDesc: "ノートパソコンのキーボードの上に顔を乗せて寝落ちした猫の写真" },
  { id: "photo3-002", kind: "photo", text: "写真で一言：釣りをするクマ、今日の言い訳は？", image: "photo3-002", imageDesc: "湖畔で釣り竿を持って座るクマ、横のバケツは空っぽの写真" },
  { id: "photo3-003", kind: "photo", text: "写真で一言：スーパーでカートを押すサル、なんて言ってる？", image: "photo3-003", imageDesc: "スーパーの通路でショッピングカートを押すサルの写真" },
  { id: "photo3-004", kind: "photo", text: "写真で一言：エプロンをつけて皿洗いをするアライグマ、なんて言ってる？", image: "photo3-004", imageDesc: "台所の流しでエプロンをつけて皿を洗うアライグマの写真" },
  { id: "photo3-005", kind: "photo", text: "写真で一言：ランドセルを背負った子犬、学校で一言は？", image: "photo3-005", imageDesc: "赤いランドセルを背負って校門の前に立つ子犬の写真" },
  { id: "photo3-006", kind: "photo", text: "写真で一言：ギターを抱えたカンガルー、なんて言ってる？", image: "photo3-006", imageDesc: "アコースティックギターを抱えて立つカンガルーの写真" },
  { id: "photo3-007", kind: "photo", text: "写真で一言：ラーメンをすするタヌキ、なんて言ってる？", image: "photo3-007", imageDesc: "屋台のカウンターでラーメンをすするタヌキの写真" },
  { id: "photo3-008", kind: "photo", text: "写真で一言：体重計から目をそらすブタ、なんて言ってる？", image: "photo3-008", imageDesc: "体重計に乗って顔を横に向けて目をそらすブタの写真" },
  { id: "photo3-009", kind: "photo", text: "写真で一言：毛を刈られたばかりのヒツジ、なんて言ってる？", image: "photo3-009", imageDesc: "毛を刈られてすっきりした体で牧場に立つヒツジの写真" },
  { id: "photo3-010", kind: "photo", text: "写真で一言：バーベルを持ち上げるアリ、なんて言ってる？", image: "photo3-010", imageDesc: "小さなバーベルを持ち上げようとするアリのマクロ写真風の一枚" },
  { id: "photo3-011", kind: "photo", text: "写真で一言：枝にぶら下がるナマケモノ、なんて言ってる？", image: "photo3-011", imageDesc: "木の枝にぶら下がってゆったりした表情のナマケモノの写真" },
  { id: "photo3-012", kind: "photo", text: "写真で一言：たこ焼きを見つめるタコ、なんて言ってる？", image: "photo3-012", imageDesc: "皿のたこ焼きをじっと見つめるタコの写真" },
  { id: "photo3-013", kind: "photo", text: "写真で一言：絶叫マシンの最前列で叫ぶこの人、なんて言ってる？", image: "photo3-013", imageDesc: "ジェットコースターの最前列で両手を上げて絶叫する男性の写真" },
  { id: "photo3-014", kind: "photo", text: "写真で一言：顔中わたあめだらけのこの子、なんて言ってる？", image: "photo3-014", imageDesc: "大きなわたあめを食べて顔中ベタベタになった子どもの写真" },
  { id: "photo3-015", kind: "photo", text: "写真で一言：回転寿司で皿を積み上げたこの人、なんて言ってる？", image: "photo3-015", imageDesc: "回転寿司のカウンターで空き皿を高く積み上げた男性の写真" },
  { id: "photo3-016", kind: "photo", text: "写真で一言：頭の上に鳥の巣を作られたこの人、なんて言ってる？", image: "photo3-016", imageDesc: "ベンチに座る男性の頭の上に鳥の巣ができて小鳥がいる写真" },
  { id: "photo3-017", kind: "photo", text: "写真で一言：顔に落書きされたまま寝てるこの人、起きて一言は？", image: "photo3-017", imageDesc: "ソファで寝ている人の顔にマジックで落書きがされている写真" },
  { id: "photo3-018", kind: "photo", text: "写真で一言：大量の風船で浮かびそうなこの子、なんて言ってる？", image: "photo3-018", imageDesc: "たくさんの風船を持って足が少し浮き上がった子どもの写真" },
  { id: "photo3-019", kind: "photo", text: "写真で一言：財布を逆さに振るこの人、なんて言ってる？", image: "photo3-019", imageDesc: "ATMの前で空の財布を逆さにして振る男性の写真" },
  { id: "photo3-020", kind: "photo", text: "写真で一言：カラオケで熱唱するおばあちゃん、なんて言ってる？", image: "photo3-020", imageDesc: "カラオケボックスでマイクを握って熱唱するおばあちゃんの写真" },
  { id: "photo3-021", kind: "photo", text: "写真で一言：靴を釣り上げたこの人、なんて言ってる？", image: "photo3-021", imageDesc: "釣り堀で魚ではなく靴を釣り上げてしまった男性の写真" },
  { id: "photo3-022", kind: "photo", text: "写真で一言：砂に埋められたこの人、なんて言ってる？", image: "photo3-022", imageDesc: "ビーチで首から下を砂に埋められた人の写真" },
  { id: "photo3-023", kind: "photo", text: "写真で一言：巨大なピザを抱えたこの人、なんて言ってる？", image: "photo3-023", imageDesc: "自分より大きなピザの箱を両手で抱える配達員の写真" },
  { id: "photo3-024", kind: "photo", text: "写真で一言：ヨガ教室で一人だけポーズが違うこの人、なんて言ってる？", image: "photo3-024", imageDesc: "ヨガ教室で一人だけ違うポーズをしている女性の写真" },
  { id: "photo3-025", kind: "photo", text: "写真で一言：笑ってるみたいなアザラシ、なんて言ってる？", image: "photo3-025", imageDesc: "笑顔のように見える表情のアザラシの写真" },
  { id: "photo3-026", kind: "photo", text: "写真で一言：びっくりして目を丸くするプレーリードッグ、なんて言ってる？", image: "photo3-026", imageDesc: "直立して目を丸く驚くプレーリードッグの写真" },
  { id: "photo3-027", kind: "photo", text: "写真で一言：ふてくされた顔のブルドッグ、なんて言ってる？", image: "photo3-027", imageDesc: "不満そうにふてくされた表情のブルドッグの写真" },
  { id: "photo3-028", kind: "photo", text: "写真で一言：眠そうなレッサーパンダ、なんて言ってる？", image: "photo3-028", imageDesc: "枝の上で眠そうに目を細めるレッサーパンダの写真" },
  { id: "photo3-029", kind: "photo", text: "写真で一言：シャボン玉を追いかける子猫、なんて言ってる？", image: "photo3-029", imageDesc: "シャボン玉に前足を伸ばして追いかける子猫の写真" },
  { id: "photo3-030", kind: "photo", text: "写真で一言：くしゃみ寸前のウサギ、なんて言ってる？", image: "photo3-030", imageDesc: "鼻をひくつかせてくしゃみしそうなウサギの写真" },
  { id: "photo3-031", kind: "photo", text: "写真で一言：怒って膨らんだフグ、なんて言ってる？", image: "photo3-031", imageDesc: "水槽で丸く膨らんで怒った様子のフグの写真" },
  { id: "photo3-032", kind: "photo", text: "写真で一言：ドヤ顔のニワトリ、なんて言ってる？", image: "photo3-032", imageDesc: "胸を張ってドヤ顔を決めるニワトリの写真" },
  { id: "photo3-033", kind: "photo", text: "写真で一言：鏡の中の自分とケンカする小鳥、なんて言ってる？", image: "photo3-033", imageDesc: "鏡に向かって威嚇するセキセイインコの写真" },
  { id: "photo3-034", kind: "photo", text: "写真で一言：初めての雪を窓から見る猫、なんて言ってる？", image: "photo3-034", imageDesc: "窓の外に降る雪をじっと見つめる室内の猫の写真" },
  { id: "photo3-035", kind: "photo", text: "写真で一言：電線に並んだムクドリたち、端っこの一羽が一言", image: "photo3-035", imageDesc: "電線にびっしり並ぶムクドリの群れと少し離れた端の一羽の写真" },
  { id: "photo3-036", kind: "photo", text: "写真で一言：店の前で整列するマネキンたち、なんて言ってる？", image: "photo3-036", imageDesc: "洋服店の前に一列に整列したマネキンたちの写真" },
  { id: "photo3-037", kind: "photo", text: "写真で一言：ひまわりの上で昼寝するテントウムシ、なんて言ってる？", image: "photo3-037", imageDesc: "ひまわりの花の上で休むテントウムシの写真" },
  { id: "photo3-038", kind: "photo", text: "写真で一言：一緒に干されたぬいぐるみ、なんて言ってる？", image: "photo3-038", imageDesc: "洗濯物と一緒に物干し竿に洗濯バサミで干されたぬいぐるみの写真" },
  { id: "photo3-039", kind: "photo", text: "写真で一言：エスカレーターの前で固まるカメ、なんて言ってる？", image: "photo3-039", imageDesc: "エスカレーターの乗り口の前で立ち止まるカメの写真" },
  { id: "photo3-040", kind: "photo", text: "写真で一言：落ち葉の山から顔を出したハリネズミ、なんて言ってる？", image: "photo3-040", imageDesc: "落ち葉の山から顔だけを出すハリネズミの写真" },
  { id: "photo3-041", kind: "photo", text: "写真で一言：こたつで顔だけ出して寝るおじいちゃん、なんて言ってる？", image: "photo3-041", imageDesc: "こたつに潜って顔だけ出して気持ちよさそうに寝るおじいちゃんの写真" },
  { id: "photo3-042", kind: "photo", text: "写真で一言：強風で暴れる洗濯物、なんて言ってる？", image: "photo3-042", imageDesc: "ベランダで強風に激しくなびく洗濯物の写真" },
  { id: "photo3-043", kind: "photo", text: "写真で一言：バス停に並ぶ雪だるま親子、なんて言ってる？", image: "photo3-043", imageDesc: "雪のバス停に並んでバスを待つ雪だるまの親子の写真" },
  { id: "photo3-044", kind: "photo", text: "写真で一言：カラーコーンのてっぺんのスズメ、なんて言ってる？", image: "photo3-044", imageDesc: "工事現場のカラーコーンのてっぺんに止まるスズメの写真" },
  { id: "photo3-045", kind: "photo", text: "写真で一言：自転車に乗れた子どもの後ろで泣くお父さん、なんて言ってる？", image: "photo3-045", imageDesc: "初めて一人で自転車に乗れた子どもの後ろで感動して泣く父親の写真" },
  { id: "photo3-046", kind: "photo", text: "写真で一言：お手伝いで床中泡だらけにしたこの子、なんて言ってる？", image: "photo3-046", imageDesc: "掃除のお手伝いで床一面を泡だらけにした子どもの写真" },
  { id: "photo3-047", kind: "photo", text: "写真で一言：会議で一人だけ居眠りするこの課長、なんて言ってる？", image: "photo3-047", imageDesc: "会議室で一人だけ舟をこいで居眠りする中年男性の写真" },
  { id: "photo3-048", kind: "photo", text: "写真で一言：大掃除そっちのけでアルバムに見入る家族、なんて言ってる？", image: "photo3-048", imageDesc: "大掃除の途中で昔のアルバムを開いて見入ってしまう家族の写真" },
  { id: "photo3-049", kind: "photo", text: "写真で一言：運動会で本気になりすぎたお父さん、なんて言ってる？", image: "photo3-049", imageDesc: "運動会の保護者リレーで本気の表情で走る父親の写真" },
  { id: "photo3-050", kind: "photo", text: "写真で一言：料理教室で一人だけ煙を出すこの生徒、なんて言ってる？", image: "photo3-050", imageDesc: "料理教室で一人だけフライパンから煙を上げている生徒の写真" }
];
var CPU_FALLBACKS = {
  boketaro: [
    "全部、俺のせいにしてください",
    "入口で店員が全員こっちを見ている",
    "説明書が全部、謎かけで書いてある",
    "帰ろうとすると、なぜか拍手が起きる",
    "中に入った瞬間、知らない人と親戚になる",
    "昨日も同じことがあって、今日は二回目です",
    "理由は聞かないでください、俺も知らないので",
    "たぶん、そういう仕様なんです",
    "とりあえず全員、一回座りましょう",
    "俺の財布が先に謝ってます",
    "今の、練習です。本番はもっとすごいです",
    "誰か、時間を戻すボタン持ってませんか"
  ],
  tsukkomi: [
    "いや、まず説明書を読んでから来てください",
    "値段が全部「時価」で、聞くと泣かれる",
    "それ、入る前に言ってほしかったやつです",
    "常連だけが知ってるルール、多すぎませんか",
    "帰り道だけ、やけに丁寧に見送られる",
    "問題はそこじゃなくて、誰も止めなかったことです",
    "三回目でやっと、普通じゃないと気づきました",
    "せめて看板に、小さくでいいので書いてください",
    "まず、なんで誰も写真を撮らなかったんですか",
    "その説明、最初の3秒で全員置いていかれてます",
    "悪くないんですけど、順番が全部逆なんですよ",
    "いや、それ昨日も同じこと言ってましたよ"
  ]
};
var playerIdField = string2().min(4).max(80);
var nameField = string2().trim().max(12).default("");
var regionField = string2().trim().max(12).optional();
var statsSchema = object({
  name: string2(),
  region: string2(),
  totalPoints: number2(),
  wins: number2(),
  losses: number2(),
  draws: number2(),
  streak: number2(),
  bestStreak: number2(),
  matchesPlayed: number2(),
  votesReceived: number2()
});
function toStats(p) {
  return {
    name: p.name,
    region: p.region,
    totalPoints: p.totalPoints,
    wins: p.wins,
    losses: p.losses,
    draws: p.draws,
    streak: p.streak,
    bestStreak: p.bestStreak,
    matchesPlayed: p.matchesPlayed,
    votesReceived: p.votesReceived
  };
}
function cleanName(name) {
  const n = name.trim().slice(0, 12);
  if (n.length === 0 || containsNgWord(n))
    return "名無し芸人";
  return n;
}
var NG_WORDS = [
  "死ね",
  "しね",
  "殺す",
  "ころす",
  "自殺",
  "氏ね",
  "セックス",
  "sex",
  "ちんこ",
  "まんこ",
  "おっぱい",
  "エロ",
  "えろ",
  "LINE交換",
  "らいん交換",
  "連絡先教えて",
  "電話番号教えて",
  "住所教えて",
  "学校名教えて",
  "本名教えて",
  "オフ会しよう",
  "クズ",
  "くず"
];
function normalizeForNg(text) {
  return text.normalize("NFKC").toLowerCase().replace(/[\s　・.,、。!！?？~〜ー\-_]/g, "").replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 96));
}
function containsNgWord(text) {
  if (/https?:\/\/|www\.[a-z0-9-]+\.[a-z]{2,}|bit\.ly\//i.test(text))
    return true;
  const normalized = normalizeForNg(text);
  return NG_WORDS.some((w) => normalized.includes(normalizeForNg(w)));
}
async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function verifyPlayerSecret(ctx, playerId, secret) {
  if (!secret || secret.length < 16)
    return false;
  const db = ctx.db();
  const rows = await db.select().from(players).where(eq(players.id, playerId));
  const player = rows[0];
  if (!player)
    return false;
  const hash = await sha256Hex(secret);
  if (!player.secretHash) {
    await db.update(players).set({ secretHash: hash }).where(eq(players.id, playerId));
    return true;
  }
  return player.secretHash === hash;
}
var cachedServerSecret = null;
async function serverSecret(ctx) {
  if (cachedServerSecret)
    return cachedServerSecret;
  const db = ctx.db();
  const rows = await db.select().from(serverSecrets).where(eq(serverSecrets.key, "handle-salt"));
  const found = rows[0];
  if (found) {
    cachedServerSecret = found.value;
    return found.value;
  }
  const value = `${crypto.randomUUID()}-${crypto.randomUUID()}`;
  await db.insert(serverSecrets).values({ key: "handle-salt", value });
  cachedServerSecret = value;
  return value;
}
async function handleFor(ctx, matchId, playerId) {
  const salt = await serverSecret(ctx);
  return (await sha256Hex(`${salt}:${matchId}:${playerId}`)).slice(0, 24);
}
async function resolveHandle(ctx, match, handle) {
  const db = ctx.db();
  const candidates = new Set;
  for (const id of [match.playerA, match.playerB, match.hostId]) {
    if (id)
      candidates.add(id);
  }
  const commentAuthors = await db.select().from(comments).where(eq(comments.matchId, match.id));
  for (const c of commentAuthors)
    candidates.add(c.authorId);
  const judgeRows = await db.select().from(judges).where(eq(judges.matchId, match.id));
  for (const j of judgeRows)
    candidates.add(j.judgeId);
  for (const id of candidates) {
    if (await handleFor(ctx, match.id, id) === handle)
      return id;
  }
  return null;
}
async function blockedIdsFor(ctx, playerId) {
  const db = ctx.db();
  const rows = await db.select({ blockerId: blocks.blockerId, blockedId: blocks.blockedId }).from(blocks).where(or(eq(blocks.blockerId, playerId), eq(blocks.blockedId, playerId)));
  const ids = new Set;
  for (const r of rows) {
    if (r.blockerId === playerId)
      ids.add(r.blockedId);
    if (r.blockedId === playerId)
      ids.add(r.blockerId);
  }
  return ids;
}
async function upsertPlayer(ctx, id, name, profile) {
  const db = ctx.db();
  const now = Date.now();
  const clean = cleanName(name);
  const cleanRegion = profile?.region === undefined ? undefined : profile.region.trim().slice(0, 12);
  const existing = await db.select().from(players).where(eq(players.id, id));
  const found = existing[0];
  if (found) {
    const updatedName = name.trim().length > 0 ? clean : found.name;
    const updatedRegion = cleanRegion === undefined ? found.region : cleanRegion;
    await db.update(players).set({
      name: updatedName,
      region: updatedRegion,
      lastSeenAt: now
    }).where(eq(players.id, id));
    return {
      ...found,
      name: updatedName,
      region: updatedRegion,
      lastSeenAt: now
    };
  }
  const row = {
    id,
    name: clean,
    region: cleanRegion ?? "",
    isComedian: 0,
    comedianVerified: 0,
    totalPoints: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    streak: 0,
    bestStreak: 0,
    matchesPlayed: 0,
    votesReceived: 0,
    secretHash: "",
    createdAt: now,
    lastSeenAt: now
  };
  await db.insert(players).values(row);
  return row;
}
function pickPrompt(usedJson) {
  let used = [];
  try {
    const parsed = JSON.parse(usedJson);
    if (Array.isArray(parsed))
      used = parsed.filter((x) => typeof x === "string");
  } catch {
    used = [];
  }
  const fresh = PROMPTS.filter((p) => !used.includes(p.id));
  const pool = fresh.length > 0 ? fresh : PROMPTS;
  const weights = [
    ["photo", 0.5],
    ["moshi", 0.09],
    ["konna", 0.11],
    ["aruaru", 0.09],
    ["serifu", 0.06],
    ["naming", 0.06],
    ["excuse", 0.06],
    ["other", 0.03]
  ];
  let roll = Math.random();
  let wantedKind = "konna";
  for (const [kind, w] of weights) {
    if (roll < w) {
      wantedKind = kind;
      break;
    }
    roll -= w;
  }
  const wantedKinds = [wantedKind];
  const preferred = pool.filter((p) => wantedKinds.includes(p.kind));
  const candidates = preferred.length > 0 ? preferred : pool;
  const chosen = candidates[Math.floor(Math.random() * candidates.length)] ?? PROMPTS[0];
  if (!chosen)
    return { prompt: "写真で一言", promptImage: null, usedJson };
  return {
    prompt: chosen.text,
    promptImage: chosen.image ?? null,
    usedJson: JSON.stringify([...used, chosen.id])
  };
}
function promptContext(match) {
  if (!match.promptImage)
    return `お題「${match.prompt}」`;
  const def = PROMPTS.find((p) => p.image === match.promptImage);
  const desc = def?.imageDesc ?? "面白い写真";
  return `お題「${match.prompt}」。写真の内容: ${desc}。この問いに答える一言（セリフやツッコミ）が回答です`;
}
function cpuFallback(persona = "boketaro", exclude = []) {
  const pool = CPU_FALLBACKS[persona];
  const fresh = pool.filter((line) => !exclude.includes(line));
  const choices = fresh.length > 0 ? fresh : pool;
  return choices[Math.floor(Math.random() * choices.length)] ?? pool[0] ?? "全部、俺のせいにしてください";
}
var ANSWER_STYLES = [
  { id: "aruaru", label: "あるある共感", how: "誰もが一度は経験した具体的な瞬間を切り取る。「あるある」とは言わず、場面の細部で共感させる（例: 傘をさした瞬間に限って、目的地に着く頃には晴れている）", kinds: ["aruaru", "konna", "other"], affinity: { boketaro: 1, tsukkomi: 2 } },
  { id: "excuse", label: "言い訳", how: "責任を、壮大すぎる理由か、どうでもよすぎる理由にすり替える。本人は真剣なのが笑いどころ（例: 遅れたのは僕じゃなくて、時計が先に諦めたんです）", kinds: ["excuse", "photo", "serifu"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "naming", label: "ネーミング", how: "名前そのもので笑わせ、短いキャッチコピーを一言添える。名前は耳で聞いてすぐ分かる言葉で（例: 「絶対起きる君」。起きないと保証書が自動で破れます）", kinds: ["naming", "moshi", "other"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "serifu", label: "セリフ", how: "登場人物（やモノ）の本音が漏れた一言にする。説明せず、セリフだけで状況が分かるように（例: その缶、開けるの遅くないですか）", kinds: ["photo", "serifu", "moshi"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "tsukkomi", label: "ツッコミ", how: "常識人の目線で、変なところを短く鋭く指摘する。比較や具体的な数字を使うと切れ味が出る（例: それ、傘じゃなくてパラボラアンテナになってますよ）", kinds: ["photo", "konna", "aruaru", "serifu"], affinity: { boketaro: 0, tsukkomi: 2 } },
  { id: "gijinka", label: "擬人化の本音", how: "モノや動物の側の都合・愚痴・本音として答える。人間側が振り回されている感じを出す（例: 夜中に開けられるの、こっちも心の準備が要るんです）", kinds: ["moshi", "photo", "other"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "analogy", label: "例え", how: "別の日常場面に例えて、ズレを分かりやすくする。例え先は身近なもの（学校・職場・家庭）から（例: 月曜の朝の自分みたいに、エンジンだけかかって進まない）", kinds: ["konna", "aruaru", "naming", "other"], affinity: { boketaro: 1, tsukkomi: 2 } },
  { id: "number", label: "具体数字", how: "妙に具体的な数字・時間・金額・回数を入れて、変なリアリティを出す。数字は1つだけ（例: 3回ノックして、返事がなければもう1回寝ます）", kinds: ["konna", "aruaru", "excuse", "moshi"], affinity: { boketaro: 1, tsukkomi: 2 } },
  { id: "reversal", label: "逆転", how: "立場や主従、原因と結果を逆にする。誰が偉いのか・誰が困っているのかをひっくり返す（例: 犬が散歩に連れて行ってくれないと、僕は外に出ません）", kinds: ["moshi", "serifu", "excuse", "other"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "announce", label: "アナウンス・店員風", how: "丁寧なアナウンスや店員の言い回しのまま、内容だけが変。丁寧さと内容の落差で笑わせる（例: お待たせいたしました。本日、やる気は品切れでございます）", kinds: ["konna", "moshi", "serifu"], affinity: { boketaro: 1, tsukkomi: 2 } },
  { id: "child", label: "子供の理屈", how: "素朴で単純な理屈だが、一理ある言い分にする。難しい言葉は使わない（例: だって宿題は、明日やるって約束したもん。明日は明日だけど）", kinds: ["excuse", "naming", "other", "photo"], affinity: { boketaro: 2, tsukkomi: 0 } },
  { id: "small", label: "小さい不幸", how: "派手な事件ではなく、地味に嫌な具体的な一場面にする。小さいほど共感と笑いが強い（例: 靴下の片方だけ、洗濯機の中で行方不明になりました）", kinds: ["konna", "aruaru", "photo"], affinity: { boketaro: 1, tsukkomi: 2 } },
  { id: "overreact", label: "過剰反応", how: "小さいことを、国家行事や大事件のように大げさに扱う。真剣さの度合いが笑いどころ（例: プリンが1個消えたので、家庭内サミットが開かれました）", kinds: ["excuse", "serifu", "naming", "aruaru"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "rule", label: "新ルール", how: "その世界に変なルールを1つだけ追加し、そのルールの具体的な運用まで言い切る（例: 遅刻した人は、その日の給食のおかわり権を失います）", kinds: ["moshi", "konna", "other"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "confession", label: "告白", how: "今まで隠していた本音や秘密を打ち明ける形にする。打ち明ける相手への気まずさも添える（例: 実は私、傘をさすタイミングを毎回間違えています）", kinds: ["photo", "serifu", "aruaru", "excuse"], affinity: { boketaro: 1, tsukkomi: 1 } },
  { id: "suttoboke", label: "第三者のすっとぼけ", how: "関係ない第三者が、状況をまったく分かっていない一言を言う。本人は善意で言っている（例: あら、今日は傘の裏側が流行りなんですね）", kinds: ["photo", "serifu", "other"], affinity: { boketaro: 2, tsukkomi: 0 } },
  { id: "jikkyo", label: "実況中継", how: "スポーツ実況のように状況を伝える。「さあ〜」とは言わず、事実の描写だけで熱を出す（例: 出た、傘が完全に裏返った！ 本人もまだ気づいていない！）", kinds: ["photo", "aruaru", "other"], affinity: { boketaro: 1, tsukkomi: 2 } },
  { id: "shazai", label: "謝罪会見", how: "大げさに謝る形で、謝る内容の小ささ・責任の取り方のズレで笑わせる（例: プリンの件は私が全責任を負い、残りは弟が食べます）", kinds: ["excuse", "serifu", "konna"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "manual", label: "取り扱い説明書", how: "そのモノ・人の「取扱注意」として淡々と答える。注意書きの具体性で笑わせる（例: 取扱注意：月曜の朝は声をかけず、コーヒーを近くに置くこと）", kinds: ["konna", "moshi", "naming"], affinity: { boketaro: 1, tsukkomi: 2 } },
  { id: "weather", label: "天気予報風", how: "予報の言い回し（「〜でしょう」「ところにより」）で、その場の状況を伝える（例: 傘の周辺では、ところにより裏返るでしょう）", kinds: ["moshi", "aruaru", "other"], affinity: { boketaro: 1, tsukkomi: 1 } },
  { id: "letter", label: "置き手紙・メモ", how: "その場に残された短いメモや置き手紙の文面として答える。書き手の事情が滲むように（例: プリンは冷蔵庫の奥に隠した。見つけた人は運がいい）", kinds: ["photo", "excuse", "serifu"], affinity: { boketaro: 2, tsukkomi: 1 } },
  { id: "history", label: "歴史に残る一言", how: "偉人の名言のような格調で、内容だけがくだらない。格調と内容の落差で笑わせる（例: 我輩は決して遅刻しない。時計の方が、勝手に進んでいるのだ）", kinds: ["serifu", "moshi", "other"], affinity: { boketaro: 2, tsukkomi: 0 } }
];
var PROMPT_KIND_GUIDANCE = {
  photo: "写真の人物（や動物）のセリフ、またはその場へのツッコミとして答える。写真の説明はしない",
  moshi: "その世界のルールが1つ変わった結果の、具体的な一場面で答える。抽象的な感想にしない",
  konna: "嫌な仕様を1つだけ具体的に言い切る。複数を並べず、一番嫌な一点に絞る",
  aruaru: "場面の細部まで具体的に。誰の・いつの・どの瞬間かが見えるようにする",
  serifu: "続きや背景が一言で分かるように。意外だが、言われれば納得できる方向へ",
  naming: "名前が主役。長く説明せず、名前と短い一言で完結させる",
  excuse: "言い訳として成立しそうで成立しない、絶妙なラインを狙う。謝罪の言葉で終わらせない",
  other: "具体的な一場面か一言で答える。抽象的な説明にしない"
};
function promptKindOf(match) {
  const def = PROMPTS.find((p) => p.text === match.prompt || match.promptImage && p.image === match.promptImage);
  return def?.kind ?? "other";
}
function pickAnswerStyles(match, persona, kind) {
  let seed = match.id * 7919 + match.round * 104729 + (persona === "tsukkomi" ? 1299709 : 15485863);
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const scored = ANSWER_STYLES.map((style) => ({
    style,
    score: (style.kinds.includes(kind) ? 3 : 0) + style.affinity[persona] * 1.5 + rand() * 1.5
  })).sort((a, b) => b.score - a.score);
  return scored.slice(0, 3).map((s) => s.style);
}
async function previousAnswers(ctx, match) {
  try {
    const db = ctx.db();
    const rows = await db.select().from(rounds).where(eq(rounds.matchId, match.id)).orderBy(desc(rounds.round));
    const answers = [];
    for (const row of rows.slice(0, 4)) {
      if (row.answerA && row.answerA !== TIMEOUT_ANSWER)
        answers.push(row.answerA);
      if (row.answerB && row.answerB !== TIMEOUT_ANSWER)
        answers.push(row.answerB);
    }
    return answers.slice(0, 6);
  } catch {
    return [];
  }
}
async function previousOwnAnswer(ctx, match, persona) {
  const ownIsA = match.mode === "aivsai" && persona === "boketaro";
  try {
    const db = ctx.db();
    const rows = await db.select().from(rounds).where(eq(rounds.matchId, match.id)).orderBy(desc(rounds.round));
    for (const row of rows.slice(0, 4)) {
      const ans = ownIsA ? row.answerA : row.answerB;
      if (ans && ans !== TIMEOUT_ANSWER)
        return ans;
    }
    return null;
  } catch {
    return null;
  }
}
var CPU_CHARACTERS = {
  boketaro: "あなたは大喜利芸人「ボケ太郎」です。天然で、少しズレた視点のボケが得意です。本人は真面目に言っているのに、どこか間違っているのが持ち味です。語尾は「です」「ます」や体言止めなど、回ごとに変えてください",
  tsukkomi: "あなたは大喜利芸人「ツッコミ次郎」です。常識人の目線で、変なところを短く鋭く切り返すのが得意です。怒鳴るのではなく、冷静に事実を指摘して笑わせます。語尾は「〜ですよ」「〜じゃないですか」など、回ごとに変えてください"
};
async function generateCpuAnswer(ctx, match, persona = "boketaro") {
  const kind = promptKindOf(match);
  const styles = pickAnswerStyles(match, persona, kind);
  const previous = await previousAnswers(ctx, match);
  const ownPrevious = await previousOwnAnswer(ctx, match, persona);
  const styleList = styles.map((s, i) => `${i + 1}. 型「${s.label}」: ${s.how}`).join(`
`);
  const avoid = previous.length > 0 ? `
この試合で既に出た回答（言い回し・オチの付け方・語尾が似ないようにしてください）:
${previous.map((a) => `- ${a}`).join(`
`)}` : "";
  const ownAvoid = ownPrevious ? `
前回のあなたの回答: 「${ownPrevious}」
今回は前回と違う型・違う語尾・違うオチの置き方にしてください。` : "";
  const prompt = [
    `${CPU_CHARACTERS[persona]}。`,
    `${promptContext(match)}。`,
    `答え方の指針: ${PROMPT_KIND_GUIDANCE[kind]}。`,
    `次の3つの型で、それぞれ1つずつ候補を作ってください。型ごとに発想を変え、似た候補を並べないこと。
${styleList}`,
    "各候補の条件:",
    "- 声で発表されるので、耳で聞いて一度で分かる言葉にする。読みにくい漢字、記号、英字の略語は避ける",
    "- 15〜45文字を目安に、オチは最後の言葉に置く。前置きや説明（「答えは」など）は付けない",
    "- お題の言葉をそのまま繰り返さない。具体的な場面・物・数字を1つ入れると強くなる",
    persona === "boketaro" ? "- 候補には必ず、具体的なモノ・場所・数字のどれか1つを入れてください" : "- 候補には必ず、おかしい点の名指し（何が・どう変か）を入れてください",
    "- 下ネタ、差別的な表現、実在の人物・番組・商品名は使わない",
    "各候補の自己評価は、次の3軸で厳しく付けてください：意外性（ありきたりな発想でないか）、具体性（場面が目に浮かぶか）、リズム（声に出して読みやすいか）。3軸の合計が高い候補が良い回答です。全候補に同じ点を付けないこと。",
    avoid,
    ownAvoid
  ].filter(Boolean).join(`
`);
  const cpuSchema = object({
    candidates: array(object({
      style: string2().max(30),
      answer: string2().min(1).max(120),
      score: number2().min(0).max(10)
    })).min(1).max(4)
  });
  const pickBest = (candidates) => {
    const usable = candidates.map((c) => ({ ...c, answer: c.answer.trim().slice(0, 80) })).filter((c) => c.answer.length >= 4 && !previous.includes(c.answer));
    if (usable.length === 0)
      return null;
    usable.sort((a, b) => b.score - a.score || a.answer.length - b.answer.length);
    return usable[0]?.answer ?? null;
  };
  try {
    const generated = await ctx.inference.complete(prompt, {
      schema: cpuSchema,
      timeout_secs: 30
    });
    const best = pickBest(generated.candidates);
    if (best)
      return best;
  } catch (e) {
    const kind = e && typeof e === "object" && "kind" in e ? String(e.kind) : "unknown";
    console.error(`[actions] generateCpuAnswer: inference failed kind=${kind}`);
  }
  try {
    if (typeof ctx.inference.completeLocal === "function") {
      const local = await ctx.inference.completeLocal(prompt, {
        schema: cpuSchema
      });
      const bestLocal = pickBest(local.candidates);
      if (bestLocal)
        return bestLocal;
    }
  } catch {}
  return cpuFallback(persona, previous);
}
var PROMPT_KIND_LABELS = {
  photo: "写真で一言",
  moshi: "もし〜だったら",
  konna: "こんな〜は嫌だ",
  aruaru: "あるある",
  serifu: "セリフ・続き",
  naming: "ネーミング",
  excuse: "言い訳",
  other: "その他"
};
var audioMimeField = _enum([
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "audio/mpeg",
  "audio/wav",
  "audio/x-m4a"
]);
var transcribeRunning = 0;
var lastTranscribeAt = new Map;
async function transcribeOnServer(ctx, playerId, audioBase64, audioMimeType) {
  const now = Date.now();
  const last = lastTranscribeAt.get(playerId) ?? 0;
  if (now - last < 2000) {
    return { ok: false, text: "", error: "少し間隔をあけてください" };
  }
  if (transcribeRunning >= 2) {
    return { ok: false, text: "", error: "文字起こしが混み合っています" };
  }
  if (lastTranscribeAt.size > 1000) {
    for (const [id, at] of lastTranscribeAt) {
      if (now - at > 60000)
        lastTranscribeAt.delete(id);
    }
  }
  lastTranscribeAt.set(playerId, now);
  transcribeRunning += 1;
  try {
    const result = await ctx.executePrivileged(privilegedContracts.transcribeAudio, { audioBase64, audioMimeType });
    return {
      ok: result.ok,
      text: result.text.replace(/\s+/g, " ").trim().slice(0, 200),
      error: result.error
    };
  } catch {
    return { ok: false, text: "", error: "文字起こし環境が使えません" };
  } finally {
    transcribeRunning -= 1;
  }
}
async function synthesizeCpuVoice(ctx, match, answer, persona = "boketaro") {
  try {
    const result = await ctx.executePrivileged(privilegedContracts.synthesizeSpeech, { text: answer, voice: persona === "tsukkomi" ? "low" : "normal" });
    if (!result.ok || !result.audioBase64)
      return null;
    const binary = atob(result.audioBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0;i < binary.length; i += 1)
      bytes[i] = binary.charCodeAt(i);
    const key = `answers/${match.id}/round-${match.round}-cpu-${Date.now()}.mp3`;
    await ctx.blobs.put(key, bytes, { contentType: "audio/mpeg" });
    return {
      key,
      durationMs: result.durationMs > 0 ? Math.min(30000, result.durationMs) : ttsEstimateMs(answer)
    };
  } catch {
    return null;
  }
}
function ttsEstimateMs(text) {
  if (!text)
    return 1500;
  return Math.min(15000, Math.max(2500, text.length * 260));
}
function sideDurationMs(audioKey, audioDurMs, answer) {
  if (audioKey) {
    return audioDurMs > 0 ? Math.min(32000, audioDurMs) : 30000;
  }
  return ttsEstimateMs(answer);
}
function voteDuration(match) {
  const revealMs = sideDurationMs(match.audioKeyA, match.audioDurAMs, match.answerA) + sideDurationMs(match.audioKeyB, match.audioDurBMs, match.answerB) + 5500 * 2 + 2500;
  return Math.min(VOTE_MAX_MS, Math.max(VOTE_MIN_MS, revealMs + VOTE_BASE_MS));
}
async function loadMatch(ctx, matchId) {
  const db = ctx.db();
  const rows = await db.select().from(matches).where(eq(matches.id, matchId));
  return rows[0] ?? null;
}
async function advanceMatch(ctx, match) {
  const db = ctx.db();
  const now = Date.now();
  let current = match;
  if (current.phase === "waiting" && now - current.updatedAt > 30 * 60000) {
    await db.update(matches).set({ phase: "cancelled", updatedAt: now }).where(eq(matches.id, current.id));
    return { ...current, phase: "cancelled", updatedAt: now };
  }
  if (current.phase === "answering" && current.mode === "cpu" && current.answerA !== null && current.answerB === null) {
    const answerB = current.cpuAnswer ?? cpuFallback();
    const filled = {
      ...current,
      answerB,
      audioKeyB: current.cpuAnswer ? current.cpuAudioKey : current.audioKeyB,
      audioDurBMs: current.cpuAnswer ? current.cpuAudioDurMs : current.audioDurBMs
    };
    const deadlineMs = now + voteDuration(filled);
    await db.update(matches).set({
      answerB: filled.answerB,
      audioKeyB: filled.audioKeyB,
      audioDurBMs: filled.audioDurBMs,
      phase: "voting",
      deadlineMs,
      updatedAt: now
    }).where(and(eq(matches.id, current.id), eq(matches.phase, "answering")));
    current = { ...filled, phase: "voting", deadlineMs, updatedAt: now };
  }
  const answeringEndsAt = Math.max(current.deadlineMs + SUBMIT_GRACE_MS, current.answerA === null ? current.holdAUntil : 0, current.answerB === null ? current.holdBUntil : 0);
  if (current.phase === "answering" && now >= answeringEndsAt) {
    const answerA = current.answerA ?? (current.mode === "aivsai" ? current.cpuAnswerA ?? cpuFallback() : TIMEOUT_ANSWER);
    const answerB = current.answerB ?? (current.mode === "cpu" || current.mode === "aivsai" ? current.cpuAnswer ?? cpuFallback() : TIMEOUT_ANSWER);
    const cpuVoice = {
      audioKeyA: current.mode === "aivsai" && current.answerA === null && current.cpuAnswerA ? current.cpuAudioKeyA : current.audioKeyA,
      audioDurAMs: current.mode === "aivsai" && current.answerA === null && current.cpuAnswerA ? current.cpuAudioDurAMs : current.audioDurAMs,
      audioKeyB: (current.mode === "cpu" || current.mode === "aivsai") && current.answerB === null && current.cpuAnswer ? current.cpuAudioKey : current.audioKeyB,
      audioDurBMs: (current.mode === "cpu" || current.mode === "aivsai") && current.answerB === null && current.cpuAnswer ? current.cpuAudioDurMs : current.audioDurBMs
    };
    const withAnswers = { ...current, answerA, answerB, ...cpuVoice };
    const deadlineMs = now + voteDuration(withAnswers);
    await db.update(matches).set({ answerA, answerB, ...cpuVoice, phase: "voting", deadlineMs, updatedAt: now }).where(and(eq(matches.id, current.id), eq(matches.phase, "answering")));
    current = { ...withAnswers, phase: "voting", deadlineMs, updatedAt: now };
  }
  if (current.phase === "judging" && now - current.updatedAt > 60000) {
    const deadlineMs = now + 12000;
    await db.update(matches).set({ phase: "voting", deadlineMs, updatedAt: now }).where(and(eq(matches.id, current.id), eq(matches.phase, "judging")));
    current = { ...current, phase: "voting", deadlineMs, updatedAt: now };
  }
  if (current.phase === "answering" && current.mode === "aivsai" && current.cpuAnswer && current.cpuAnswerA && now >= current.deadlineMs - 1e4) {
    const ready = {
      ...current,
      answerA: current.cpuAnswerA,
      answerB: current.cpuAnswer,
      audioKeyA: current.cpuAudioKeyA,
      audioKeyB: current.cpuAudioKey,
      audioDurAMs: current.cpuAudioDurAMs,
      audioDurBMs: current.cpuAudioDurMs
    };
    const deadlineMs = now + voteDuration(ready);
    await db.update(matches).set({
      answerA: ready.answerA,
      answerB: ready.answerB,
      audioKeyA: ready.audioKeyA,
      audioKeyB: ready.audioKeyB,
      audioDurAMs: ready.audioDurAMs,
      audioDurBMs: ready.audioDurBMs,
      phase: "voting",
      deadlineMs,
      updatedAt: now
    }).where(and(eq(matches.id, current.id), eq(matches.round, current.round), eq(matches.phase, "answering")));
    current = { ...ready, phase: "voting", deadlineMs, updatedAt: now };
  }
  if (current.phase === "voting" && now >= current.deadlineMs) {
    current = await finalizeVotingRound(ctx, current);
  }
  if (current.phase === "round_result" && now >= current.deadlineMs) {
    current = await startNextRound(ctx, current);
  }
  return current;
}
async function startNextRound(ctx, match) {
  const db = ctx.db();
  const now = Date.now();
  const { prompt, promptImage, usedJson } = pickPrompt(match.usedPrompts);
  const next = {
    ...match,
    phase: "answering",
    round: match.round + 1,
    prompt,
    promptImage,
    answerA: null,
    answerB: null,
    audioKeyA: null,
    audioKeyB: null,
    audioDurAMs: 0,
    audioDurBMs: 0,
    deadlineMs: now + PROMPT_READ_MS + (match.mode === "aivsai" ? 15000 : ANSWER_MS),
    holdAUntil: 0,
    holdBUntil: 0,
    cpuAnswer: null,
    cpuAudioKey: null,
    cpuAudioDurMs: 0,
    cpuAnswerA: null,
    cpuAudioKeyA: null,
    cpuAudioDurAMs: 0,
    cpuGeneratingAt: 0,
    usedPrompts: usedJson,
    updatedAt: now
  };
  await db.update(matches).set({
    phase: next.phase,
    round: next.round,
    prompt: next.prompt,
    promptImage: next.promptImage,
    answerA: null,
    answerB: null,
    audioKeyA: null,
    audioKeyB: null,
    audioDurAMs: 0,
    audioDurBMs: 0,
    deadlineMs: next.deadlineMs,
    holdAUntil: 0,
    holdBUntil: 0,
    cpuAnswer: null,
    cpuAudioKey: null,
    cpuAudioDurMs: 0,
    cpuAnswerA: null,
    cpuAudioKeyA: null,
    cpuAudioDurAMs: 0,
    cpuGeneratingAt: 0,
    usedPrompts: next.usedPrompts,
    updatedAt: now
  }).where(and(eq(matches.id, match.id), eq(matches.phase, "round_result")));
  return next;
}
async function beginAnswering(ctx, match) {
  const db = ctx.db();
  const now = Date.now();
  const { prompt, promptImage, usedJson } = pickPrompt("[]");
  const next = {
    ...match,
    phase: "answering",
    round: 1,
    prompt,
    promptImage,
    answerA: null,
    answerB: null,
    audioKeyA: null,
    audioKeyB: null,
    audioDurAMs: 0,
    audioDurBMs: 0,
    deadlineMs: now + PROMPT_READ_MS + (match.mode === "aivsai" ? 15000 : ANSWER_MS),
    holdAUntil: 0,
    holdBUntil: 0,
    cpuAnswer: null,
    cpuAudioKey: null,
    cpuAudioDurMs: 0,
    cpuAnswerA: null,
    cpuAudioKeyA: null,
    cpuAudioDurAMs: 0,
    cpuGeneratingAt: 0,
    usedPrompts: usedJson,
    updatedAt: now
  };
  await db.update(matches).set({
    phase: "answering",
    round: 1,
    prompt,
    promptImage,
    answerA: null,
    answerB: null,
    audioKeyA: null,
    audioKeyB: null,
    audioDurAMs: 0,
    audioDurBMs: 0,
    deadlineMs: next.deadlineMs,
    holdAUntil: 0,
    holdBUntil: 0,
    cpuAnswer: null,
    cpuAudioKey: null,
    cpuAudioDurMs: 0,
    cpuAnswerA: null,
    cpuAudioKeyA: null,
    cpuAudioDurAMs: 0,
    cpuGeneratingAt: 0,
    usedPrompts: usedJson,
    updatedAt: now
  }).where(eq(matches.id, match.id));
  return next;
}
async function voteCounts(ctx, matchId, round) {
  const db = ctx.db();
  const rows = await db.select({ kind: votes.kind, choice: votes.choice }).from(votes).where(and(eq(votes.matchId, matchId), eq(votes.round, round)));
  const audience = rows.filter((v) => v.kind === "audience");
  const judge = rows.filter((v) => v.kind === "judge");
  return {
    a: audience.filter((v) => v.choice === "a").length,
    b: audience.filter((v) => v.choice === "b").length,
    judgeA: judge.filter((v) => v.choice === "a").length,
    judgeB: judge.filter((v) => v.choice === "b").length
  };
}
async function applyStats(ctx, match) {
  if (match.statsApplied === 1)
    return;
  const db = ctx.db();
  const roundRows = await db.select().from(rounds).where(eq(rounds.matchId, match.id));
  const votesForA = roundRows.reduce((sum, r) => sum + r.votesA + r.judgeVotesA, 0);
  const votesForB = roundRows.reduce((sum, r) => sum + r.votesB + r.judgeVotesB, 0);
  const sides = [
    { playerId: match.playerA, name: match.nameA, score: match.scoreA, votes: votesForA },
    { playerId: match.playerB, name: match.nameB, score: match.scoreB, votes: votesForB }
  ];
  for (const side of sides) {
    if (!side.playerId || side.playerId === CPU_ID || side.playerId === CPU2_ID)
      continue;
    const player = await upsertPlayer(ctx, side.playerId, side.name ?? "");
    const isWin = match.winnerId === side.playerId;
    const isDraw = match.winnerId === null;
    const streak = isWin ? player.streak + 1 : isDraw ? player.streak : 0;
    await db.update(players).set({
      totalPoints: player.totalPoints + side.score,
      wins: player.wins + (isWin ? 1 : 0),
      losses: player.losses + (!isWin && !isDraw ? 1 : 0),
      draws: player.draws + (isDraw ? 1 : 0),
      streak,
      bestStreak: Math.max(player.bestStreak, streak),
      matchesPlayed: player.matchesPlayed + 1,
      votesReceived: player.votesReceived + side.votes,
      lastSeenAt: Date.now()
    }).where(eq(players.id, side.playerId));
  }
  await db.update(matches).set({ statsApplied: 1, updatedAt: Date.now() }).where(eq(matches.id, match.id));
}
async function finishMatch(ctx, match, winnerId) {
  const db = ctx.db();
  const finished = {
    ...match,
    phase: "finished",
    winnerId,
    deadlineMs: 0,
    updatedAt: Date.now()
  };
  await db.update(matches).set({ phase: "finished", winnerId, deadlineMs: 0, updatedAt: finished.updatedAt }).where(eq(matches.id, match.id));
  await applyStats(ctx, finished);
  return finished;
}
var LOCAL_JUDGE_AXES = [
  {
    score: (t) => (/[0-9０-９]/.test(t) ? 2 : 0) + (/「|『/.test(t) ? 1 : 0) + (t && t.length >= 15 ? 1 : 0),
    comments: [
      "具体的な場面が浮かんで笑えた",
      "数字の具体性が効いている",
      "細部の描写が刺さった"
    ]
  },
  {
    score: (t) => (/実は|まさか|なぜか|勝手に|全部|逆に/.test(t) ? 2 : 0) + (/！|!/.test(t) ? 1 : 0) + (t && t.length >= 12 ? 1 : 0),
    comments: [
      "その発想はなかった、見事だった",
      "逆転の発想が効いていた",
      "斜め上からの切り口が良かった"
    ]
  },
  {
    score: (t) => (t && t.length >= 12 && t.length <= 35 ? 2 : 0) + (/、/.test(t) ? 1 : 0) + (/(です|ます|よ|だ)$/.test((t || "").trim()) ? 1 : 0),
    comments: [
      "短くて耳に残る一言だった",
      "間（ま）の取り方が良かった",
      "声に出して気持ちいい流れだった"
    ]
  }
];
function localJudgeDecision(first, second, index) {
  const axis = LOCAL_JUDGE_AXES[index % LOCAL_JUDGE_AXES.length];
  const sa = axis.score(first) + Math.random() * 1.5;
  const sb = axis.score(second) + Math.random() * 1.5;
  const winner = sa === sb ? Math.random() < 0.5 ? "first" : "second" : sa > sb ? "first" : "second";
  return {
    winner,
    comment: axis.comments[Math.floor(Math.random() * axis.comments.length)]
  };
}
async function finalizeVotingRound(ctx, match) {
  if (match.phase !== "voting")
    return match;
  const db = ctx.db();
  const now = Date.now();
  const claimed = await db.update(matches).set({ phase: "judging", updatedAt: now }).where(and(eq(matches.id, match.id), eq(matches.phase, "voting"))).returning();
  if (claimed.length === 0) {
    return await loadMatch(ctx, match.id) ?? match;
  }
  const counts = await voteCounts(ctx, match.id, match.round);
  const prevAnswers = await previousAnswers(ctx, match);
  const answerA = match.mode === "aivsai" && (!match.answerA?.trim() || match.answerA === TIMEOUT_ANSWER) ? match.cpuAnswerA ?? cpuFallback("boketaro", prevAnswers) : match.answerA?.trim() || TIMEOUT_ANSWER;
  const answerB = (match.mode === "cpu" || match.mode === "aivsai") && (!match.answerB?.trim() || match.answerB === TIMEOUT_ANSWER) ? match.cpuAnswer ?? cpuFallback("boketaro", prevAnswers) : match.answerB?.trim() || TIMEOUT_ANSWER;
  let judgeA = counts.judgeA;
  let judgeB = counts.judgeB;
  const humanJudgeVotes = judgeA + judgeB;
  let aiJudgeNote = "";
  if (humanJudgeVotes < MIN_JUDGES) {
    const needed = MIN_JUDGES - humanJudgeVotes;
    const flip = Math.random() < 0.5;
    const first = flip ? answerB : answerA;
    const second = flip ? answerA : answerB;
    const judgeSchema = object({
      judges: array(object({
        winner: _enum(["first", "second"]),
        comment: string2().max(60)
      })).min(1).max(3)
    });
    const judgePrompt = `あなたは大喜利大会の審査員${needed}人分を演じます。${promptContext(match)}。2つの回答を比べ、各審査員が面白い方を選んでください。審査員ごとに好みの軸を持たせてください：1人目は具体的な場面がある方、2人目は意外な発想の方、3人目は声に出してリズムが良い方を好みます（人数が少ない場合は先の軸から使ってください）。
回答1: ${first}
回答2: ${second}
${needed}人分の判定と、それぞれ30文字以内の短い講評を返してください。`;
    let decisions = [];
    try {
      const judged = await ctx.inference.complete(judgePrompt, {
        schema: judgeSchema,
        timeout_secs: 20
      });
      decisions = judged.judges.slice(0, needed);
    } catch (e) {
      const kind = e && typeof e === "object" && "kind" in e ? String(e.kind) : "unknown";
      console.error(`[actions] ai judge failed kind=${kind}; filling locally`);
      decisions = [];
    }
    if (decisions.length < needed) {
      const missing = needed - decisions.length;
      try {
        if (typeof ctx.inference.completeLocal === "function") {
          const local = await ctx.inference.completeLocal(judgePrompt, {
            schema: judgeSchema
          });
          decisions = decisions.concat(local.judges.slice(0, missing));
        }
      } catch {}
      while (decisions.length < needed) {
        decisions.push(localJudgeDecision(first, second, decisions.length));
      }
    }
    for (const d of decisions) {
      const winnerIsA = flip ? d.winner === "second" : d.winner === "first";
      if (winnerIsA)
        judgeA += 1;
      else
        judgeB += 1;
    }
    const firstComment = decisions[0]?.comment.trim();
    aiJudgeNote = firstComment ? `AI審査員${decisions.length}人が参加「${firstComment}」` : `AI審査員${decisions.length}人が参加`;
  }
  if (judgeA + judgeB === 0) {
    if (Math.random() < 0.5)
      judgeA = 1;
    else
      judgeB = 1;
    if (!aiJudgeNote)
      aiJudgeNote = "AI審査員が参加";
    console.error("[actions] judge votes were zero; forced one local vote");
  }
  const audienceBonusA = counts.a > counts.b ? 1 : 0;
  const audienceBonusB = counts.b > counts.a ? 1 : 0;
  let pointsA = judgeA + audienceBonusA;
  let pointsB = judgeB + audienceBonusB;
  const judgeTotal = judgeA + judgeB;
  const parts = [];
  if (judgeTotal > 0)
    parts.push(`審査員判定 ${judgeA} 対 ${judgeB}`);
  if (counts.a + counts.b > 0) {
    parts.push(counts.a === counts.b ? `観客投票 ${counts.a} 対 ${counts.b} は同点` : `観客投票 ${counts.a} 対 ${counts.b} で観客ポイント+1`);
  }
  if (aiJudgeNote)
    parts.push(aiJudgeNote);
  const judgeComment = parts.length > 0 ? parts.join("。") : "判定がつかず、このラウンドはポイントなし";
  const scoreA = match.scoreA + pointsA;
  const scoreB = match.scoreB + pointsB;
  const existingRounds = await db.select().from(rounds).where(and(eq(rounds.matchId, match.id), eq(rounds.round, match.round))).limit(1);
  const existingRound = existingRounds[0];
  if (existingRound) {
    judgeA = existingRound.judgeVotesA;
    judgeB = existingRound.judgeVotesB;
    pointsA = existingRound.pointsA;
    pointsB = existingRound.pointsB;
  } else {
    await db.insert(rounds).values({
      matchId: match.id,
      round: match.round,
      prompt: match.prompt,
      promptImage: match.promptImage,
      answerA,
      answerB,
      audioKeyA: match.audioKeyA,
      audioKeyB: match.audioKeyB,
      votesA: counts.a,
      votesB: counts.b,
      judgeVotesA: judgeA,
      judgeVotesB: judgeB,
      pointsA,
      pointsB,
      judgeComment,
      createdAt: Date.now()
    });
  }
  const updated = {
    ...match,
    answerA,
    answerB,
    scoreA,
    scoreB,
    lastVotesA: counts.a,
    lastVotesB: counts.b,
    lastJudgeA: judgeA,
    lastJudgeB: judgeB,
    lastPointsA: pointsA,
    lastPointsB: pointsB,
    lastJudgeComment: judgeComment,
    updatedAt: Date.now()
  };
  const reachedTarget = scoreA >= TARGET_SCORE || scoreB >= TARGET_SCORE;
  const lastRound = match.round >= MAX_ROUNDS;
  const tied = scoreA === scoreB;
  if (reachedTarget && !tied || lastRound) {
    await db.update(matches).set({
      answerA,
      answerB,
      scoreA,
      scoreB,
      lastVotesA: counts.a,
      lastVotesB: counts.b,
      lastJudgeA: judgeA,
      lastJudgeB: judgeB,
      lastPointsA: pointsA,
      lastPointsB: pointsB,
      lastJudgeComment: judgeComment,
      updatedAt: Date.now()
    }).where(eq(matches.id, match.id));
    const winnerId = scoreA === scoreB ? null : scoreA > scoreB ? match.playerA : match.playerB;
    return finishMatch(ctx, updated, winnerId);
  }
  const resultDeadlineMs = Date.now() + RESULT_MS;
  await db.update(matches).set({
    phase: "round_result",
    answerA,
    answerB,
    scoreA,
    scoreB,
    lastVotesA: counts.a,
    lastVotesB: counts.b,
    lastJudgeA: judgeA,
    lastJudgeB: judgeB,
    lastPointsA: pointsA,
    lastPointsB: pointsB,
    lastJudgeComment: judgeComment,
    deadlineMs: resultDeadlineMs,
    updatedAt: Date.now()
  }).where(eq(matches.id, match.id));
  return {
    ...updated,
    phase: "round_result",
    deadlineMs: resultDeadlineMs,
    updatedAt: Date.now()
  };
}
async function activeMatchFor(ctx, playerId) {
  const db = ctx.db();
  const rows = await db.select().from(matches).where(and(inArray(matches.phase, ["waiting", "answering", "voting", "judging", "round_result"]), gt(matches.updatedAt, Date.now() - 30 * 60000), or(eq(matches.playerA, playerId), eq(matches.playerB, playerId), eq(matches.hostId, playerId)))).orderBy(desc(matches.id)).limit(10);
  return rows.find((m) => m.playerA === playerId || m.playerB === playerId || m.hostId === playerId) ?? null;
}
var QUEUE_FRESH_MS = 90000;
function freshQueueWhere(now) {
  const cutoff = now - QUEUE_FRESH_MS;
  return or(gt(queueEntries.lastSeenAt, cutoff), gt(queueEntries.joinedAt, cutoff));
}
async function freshQueueCandidates(ctx, excludePlayerId, now) {
  const db = ctx.db();
  return db.select().from(queueEntries).where(and(freshQueueWhere(now), ne(queueEntries.playerId, excludePlayerId))).orderBy(asc(queueEntries.joinedAt)).limit(50);
}
async function freshQueueCount(ctx, now) {
  const db = ctx.db();
  const rows = await db.select({ count: sql`count(*)` }).from(queueEntries).where(freshQueueWhere(now));
  return Number(rows[0]?.count ?? 0);
}
function makeCode() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0;i < 4; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)] ?? "A";
  }
  return code;
}
var matchViewSchema = object({
  id: number2(),
  code: string2().nullable(),
  mode: _enum(["random", "private", "cpu", "aivsai"]),
  phase: _enum([
    "waiting",
    "answering",
    "voting",
    "judging",
    "round_result",
    "finished",
    "cancelled"
  ]),
  round: number2(),
  scoreA: number2(),
  scoreB: number2(),
  prompt: string2(),
  promptImage: string2().nullable(),
  nameA: string2().nullable(),
  nameB: string2().nullable(),
  regionA: string2().nullable(),
  regionB: string2().nullable(),
  hasPlayerA: boolean2(),
  hasPlayerB: boolean2(),
  isA: boolean2(),
  isB: boolean2(),
  isHost: boolean2(),
  avatarSeedA: string2(),
  avatarSeedB: string2(),
  opponentHandle: string2().nullable(),
  opponentName: string2().nullable(),
  opponentBlocked: boolean2(),
  answerA: string2().nullable(),
  answerB: string2().nullable(),
  audioUrlA: string2().nullable(),
  audioUrlB: string2().nullable(),
  submittedA: boolean2(),
  submittedB: boolean2(),
  holdingA: boolean2(),
  holdingB: boolean2(),
  answerWindowMs: number2(),
  deadlineMs: number2(),
  voteWindowMs: number2(),
  serverNow: number2(),
  votesA: number2(),
  votesB: number2(),
  judgeVotesA: number2(),
  judgeVotesB: number2(),
  myVote: _enum(["a", "b"]).nullable(),
  winnerSide: _enum(["a", "b"]).nullable(),
  lastVotesA: number2(),
  lastVotesB: number2(),
  lastJudgeA: number2(),
  lastJudgeB: number2(),
  lastPointsA: number2(),
  lastPointsB: number2(),
  lastJudgeComment: string2(),
  targetScore: number2(),
  maxRounds: number2()
});
var Actions = {
  getLobby: defineAction({
    description: "ロビー情報（自分の戦績・待機人数・進行中の公開対戦・ランキング）を返す。",
    request: object({
      playerId: playerIdField,
      name: nameField,
      region: regionField,
      playerSecret: string2().min(16).max(128).optional()
    }),
    response: object({
      me: statsSchema,
      queueCount: number2(),
      inQueue: boolean2(),
      queueJoinedAt: number2().nullable(),
      queueAiTimeoutMs: number2(),
      serverNow: number2(),
      myMatchId: number2().nullable(),
      live: array(object({
        id: number2(),
        mode: _enum(["random", "private", "cpu", "aivsai"]),
        phase: string2(),
        round: number2(),
        nameA: string2().nullable(),
        nameB: string2().nullable(),
        regionA: string2().nullable(),
        regionB: string2().nullable(),
        scoreA: number2(),
        scoreB: number2(),
        judgeCount: number2()
      })),
      ranking: array(statsSchema),
      regionRanking: array(object({
        region: string2(),
        players: number2(),
        wins: number2(),
        losses: number2(),
        matchesPlayed: number2(),
        totalPoints: number2()
      })),
      todayBest: object({
        prompt: string2(),
        promptImage: string2().nullable(),
        answer: string2(),
        name: string2(),
        region: string2(),
        points: number2(),
        judgeVotes: number2(),
        audienceVotes: number2(),
        audioUrl: string2().nullable()
      }).nullable()
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      if (args.playerSecret) {
        await verifyPlayerSecret(ctx, args.playerId, args.playerSecret);
      }
      const now = Date.now();
      const mineRows = await db.select().from(queueEntries).where(eq(queueEntries.playerId, args.playerId)).limit(1);
      const mine = mineRows[0];
      if (mine) {
        await db.update(queueEntries).set({ lastSeenAt: now, name: me.name, region: me.region }).where(eq(queueEntries.playerId, args.playerId));
      }
      const queueCount = Math.max(mine ? 1 : 0, await freshQueueCount(ctx, now));
      const myMatch = await activeMatchFor(ctx, args.playerId);
      if (myMatch && myMatch.phase !== "waiting" && mine) {
        await db.delete(queueEntries).where(eq(queueEntries.playerId, args.playerId));
      }
      const liveRows = await db.select({
        id: matches.id,
        mode: matches.mode,
        phase: matches.phase,
        round: matches.round,
        nameA: matches.nameA,
        nameB: matches.nameB,
        regionA: matches.regionA,
        regionB: matches.regionB,
        scoreA: matches.scoreA,
        scoreB: matches.scoreB
      }).from(matches).where(and(ne(matches.mode, "private"), inArray(matches.phase, ["answering", "voting", "judging", "round_result"]), gt(matches.updatedAt, now - 15 * 60000))).orderBy(desc(matches.id)).limit(12);
      const rankingRows = await db.select({
        name: players.name,
        region: players.region,
        totalPoints: players.totalPoints,
        wins: players.wins,
        losses: players.losses,
        draws: players.draws,
        streak: players.streak,
        bestStreak: players.bestStreak,
        matchesPlayed: players.matchesPlayed,
        votesReceived: players.votesReceived
      }).from(players).where(gt(players.matchesPlayed, 0)).orderBy(desc(players.wins), desc(players.totalPoints)).limit(20);
      const judgeRows = liveRows.length ? await db.select({ matchId: judges.matchId }).from(judges).where(inArray(judges.matchId, liveRows.map((m) => m.id))) : [];
      const regionRows = await db.select({
        region: players.region,
        players: sql`count(*)`,
        wins: sql`coalesce(sum(${players.wins}), 0)`,
        losses: sql`coalesce(sum(${players.losses}), 0)`,
        matchesPlayed: sql`coalesce(sum(${players.matchesPlayed}), 0)`,
        totalPoints: sql`coalesce(sum(${players.totalPoints}), 0)`
      }).from(players).where(and(ne(players.region, ""), gt(players.matchesPlayed, 0))).groupBy(players.region).orderBy(desc(sql`coalesce(sum(${players.wins}), 0)`), desc(sql`coalesce(sum(${players.totalPoints}), 0)`)).limit(10);
      const regionRanking = regionRows.map((r) => ({
        region: r.region,
        players: Number(r.players),
        wins: Number(r.wins),
        losses: Number(r.losses),
        matchesPlayed: Number(r.matchesPlayed),
        totalPoints: Number(r.totalPoints)
      }));
      const jst = new Date(now + 9 * 60 * 60 * 1000);
      const todayStartMs = Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate()) - 9 * 60 * 60 * 1000;
      const todayRounds = await db.select({
        matchId: rounds.matchId,
        prompt: rounds.prompt,
        promptImage: rounds.promptImage,
        answerA: rounds.answerA,
        answerB: rounds.answerB,
        audioKeyA: rounds.audioKeyA,
        audioKeyB: rounds.audioKeyB,
        votesA: rounds.votesA,
        votesB: rounds.votesB,
        judgeVotesA: rounds.judgeVotesA,
        judgeVotesB: rounds.judgeVotesB,
        pointsA: rounds.pointsA,
        pointsB: rounds.pointsB
      }).from(rounds).where(gte(rounds.createdAt, todayStartMs)).orderBy(desc(rounds.id)).limit(300);
      let todayBest = null;
      if (todayRounds.length > 0) {
        const matchIds = [...new Set(todayRounds.map((r) => r.matchId))];
        const matchRows = await db.select({
          id: matches.id,
          nameA: matches.nameA,
          nameB: matches.nameB,
          regionA: matches.regionA,
          regionB: matches.regionB,
          playerA: matches.playerA,
          playerB: matches.playerB
        }).from(matches).where(inArray(matches.id, matchIds));
        const matchById = new Map(matchRows.map((m) => [m.id, m]));
        let bestScore = -1;
        let bestAudioKey = null;
        for (const r of todayRounds) {
          const m = matchById.get(r.matchId);
          if (!m)
            continue;
          const sides = [
            { answer: r.answerA, points: r.pointsA, judge: r.judgeVotesA, audience: r.votesA, name: m.nameA, region: m.regionA, playerId: m.playerA, audioKey: r.audioKeyA },
            { answer: r.answerB, points: r.pointsB, judge: r.judgeVotesB, audience: r.votesB, name: m.nameB, region: m.regionB, playerId: m.playerB, audioKey: r.audioKeyB }
          ];
          for (const side of sides) {
            if (!side.name || !side.answer.trim() || side.answer.startsWith("（時間切れ") || side.answer.startsWith("（音声回答"))
              continue;
            const score = side.points * 100 + side.judge * 10 + side.audience;
            if (score > bestScore) {
              bestScore = score;
              bestAudioKey = side.audioKey;
              todayBest = {
                prompt: r.prompt,
                promptImage: r.promptImage,
                answer: side.answer,
                name: side.name,
                region: side.region ?? "",
                points: side.points,
                judgeVotes: side.judge,
                audienceVotes: side.audience,
                audioUrl: null
              };
            }
          }
        }
        if (todayBest && bestAudioKey) {
          todayBest = { ...todayBest, audioUrl: await ctx.blobs.getUrl(bestAudioKey) };
        }
      }
      return {
        me: toStats(me),
        queueCount,
        inQueue: Boolean(mine),
        queueJoinedAt: mine ? mine.joinedAt : null,
        queueAiTimeoutMs: QUEUE_AI_TIMEOUT_MS,
        serverNow: now,
        myMatchId: myMatch?.id ?? null,
        live: liveRows.map((m) => ({
          id: m.id,
          mode: m.mode,
          phase: m.phase,
          round: m.round,
          nameA: m.nameA,
          nameB: m.nameB,
          regionA: m.regionA,
          regionB: m.regionB,
          scoreA: m.scoreA,
          scoreB: m.scoreB,
          judgeCount: judgeRows.filter((j) => j.matchId === m.id).length
        })),
        ranking: rankingRows.map(toStats),
        regionRanking,
        todayBest
      };
    }
  }),
  joinQueue: defineAction({
    description: "ランダムマッチの待機列に入り、相手がいれば対戦を開始する。",
    request: object({ playerId: playerIdField, name: nameField, region: regionField }),
    response: object({
      status: _enum(["matched", "waiting"]),
      matchId: number2().nullable(),
      queueCount: number2()
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const now = Date.now();
      const existing = await activeMatchFor(ctx, args.playerId);
      if (existing && existing.phase !== "waiting") {
        return { status: "matched", matchId: existing.id, queueCount: 0 };
      }
      const queueRows = await freshQueueCandidates(ctx, args.playerId, now);
      const blocked = await blockedIdsFor(ctx, args.playerId);
      const opponent = queueRows.find((q) => !blocked.has(q.playerId));
      if (opponent) {
        await db.delete(queueEntries).where(inArray(queueEntries.playerId, [args.playerId, opponent.playerId]));
        const inserted = await db.insert(matches).values({
          code: null,
          mode: "random",
          hostId: null,
          playerA: opponent.playerId,
          playerB: args.playerId,
          nameA: opponent.name,
          nameB: me.name,
          regionA: opponent.region,
          regionB: me.region,
          phase: "waiting",
          createdAt: now,
          updatedAt: now
        }).returning();
        const match = inserted[0];
        if (!match)
          throw new Error("対戦の作成に失敗しました");
        await beginAnswering(ctx, match);
        ctx.invalidateQueries();
        return { status: "matched", matchId: match.id, queueCount: 0 };
      }
      await db.delete(queueEntries).where(eq(queueEntries.playerId, args.playerId));
      await db.insert(queueEntries).values({
        playerId: args.playerId,
        name: me.name,
        region: me.region,
        joinedAt: now,
        lastSeenAt: now
      });
      ctx.invalidateQueries();
      return {
        status: "waiting",
        matchId: null,
        queueCount: Math.max(1, await freshQueueCount(ctx, now))
      };
    }
  }),
  cancelQueue: defineAction({
    description: "ランダムマッチの待機をやめる。",
    request: object({ playerId: playerIdField }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      await db.delete(queueEntries).where(eq(queueEntries.playerId, args.playerId));
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  queueTimeoutToCpu: defineAction({
    description: "ランダムマッチで30秒待っても相手が見つからない場合に、AI芸人戦へ自動接続する。",
    request: object({ playerId: playerIdField, name: nameField, region: regionField }),
    response: object({
      status: _enum(["cpu", "matched", "waiting"]),
      matchId: number2().nullable()
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const now = Date.now();
      const existing = await activeMatchFor(ctx, args.playerId);
      if (existing && existing.phase !== "waiting") {
        return { status: "matched", matchId: existing.id };
      }
      const mineRows = await db.select().from(queueEntries).where(eq(queueEntries.playerId, args.playerId)).limit(1);
      const mine = mineRows[0];
      if (!mine || now - mine.joinedAt < QUEUE_AI_TIMEOUT_MS) {
        return { status: "waiting", matchId: null };
      }
      const blocked = await blockedIdsFor(ctx, args.playerId);
      const queueRows = await freshQueueCandidates(ctx, args.playerId, now);
      const opponent = queueRows.find((q) => !blocked.has(q.playerId));
      await db.delete(queueEntries).where(inArray(queueEntries.playerId, opponent ? [args.playerId, opponent.playerId] : [args.playerId]));
      const inserted = await db.insert(matches).values(opponent ? {
        code: null,
        mode: "random",
        hostId: null,
        playerA: opponent.playerId,
        playerB: args.playerId,
        nameA: opponent.name,
        nameB: me.name,
        regionA: opponent.region,
        regionB: me.region,
        phase: "waiting",
        createdAt: now,
        updatedAt: now
      } : {
        code: null,
        mode: "cpu",
        hostId: args.playerId,
        playerA: args.playerId,
        playerB: CPU_ID,
        nameA: me.name,
        nameB: CPU_NAME,
        regionA: me.region,
        regionB: CPU_REGION,
        phase: "waiting",
        createdAt: now,
        updatedAt: now
      }).returning();
      const match = inserted[0];
      if (!match)
        throw new Error("対戦の作成に失敗しました");
      await beginAnswering(ctx, match);
      ctx.invalidateQueries();
      return {
        status: opponent ? "matched" : "cpu",
        matchId: match.id
      };
    }
  }),
  createRoom: defineAction({
    description: "合言葉コード付きの部屋を作る（出場者として、または司会として）。",
    request: object({
      playerId: playerIdField,
      name: nameField,
      region: regionField,
      role: _enum(["player", "host"])
    }),
    response: object({ matchId: number2(), code: string2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const now = Date.now();
      let code = makeCode();
      for (let i = 0;i < 5; i += 1) {
        const clash = await db.select().from(matches).where(and(eq(matches.code, code), inArray(matches.phase, [
          "waiting",
          "answering",
          "voting",
          "judging",
          "round_result"
        ])));
        if (clash.length === 0)
          break;
        code = makeCode();
      }
      await db.delete(queueEntries).where(eq(queueEntries.playerId, args.playerId));
      const inserted = await db.insert(matches).values({
        code,
        mode: "private",
        hostId: args.playerId,
        playerA: args.role === "player" ? args.playerId : null,
        playerB: null,
        nameA: args.role === "player" ? me.name : null,
        nameB: null,
        regionA: args.role === "player" ? me.region : null,
        regionB: null,
        phase: "waiting",
        createdAt: now,
        updatedAt: now
      }).returning();
      const match = inserted[0];
      if (!match)
        throw new Error("部屋の作成に失敗しました");
      ctx.invalidateQueries();
      return { matchId: match.id, code };
    }
  }),
  joinRoom: defineAction({
    description: "合言葉コードで部屋に入る（出場枠が空いていれば出場、なければ観戦）。",
    request: object({
      playerId: playerIdField,
      name: nameField,
      region: regionField,
      code: string2().trim().min(4, "コードを入力してください").max(8),
      role: _enum(["player", "spectator"])
    }),
    response: object({
      matchId: number2().nullable(),
      assignedRole: _enum(["player", "spectator", "host"]).nullable(),
      error: string2().nullable()
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const code = args.code.trim().toUpperCase();
      const rows = await db.select().from(matches).where(and(eq(matches.code, code), inArray(matches.phase, [
        "waiting",
        "answering",
        "voting",
        "judging",
        "round_result"
      ]))).orderBy(desc(matches.id)).limit(1);
      const match = rows[0];
      if (!match) {
        return { matchId: null, assignedRole: null, error: "そのコードの部屋が見つかりません" };
      }
      if (match.hostId === args.playerId && match.playerA !== args.playerId) {
        return { matchId: match.id, assignedRole: "host", error: null };
      }
      if (match.playerA === args.playerId || match.playerB === args.playerId) {
        return { matchId: match.id, assignedRole: "player", error: null };
      }
      if (args.role === "player" && match.phase === "waiting") {
        if (!match.playerA) {
          await db.update(matches).set({ playerA: args.playerId, nameA: me.name, regionA: me.region, updatedAt: Date.now() }).where(eq(matches.id, match.id));
          ctx.invalidateQueries();
          return { matchId: match.id, assignedRole: "player", error: null };
        }
        if (!match.playerB) {
          const updated = {
            ...match,
            playerB: args.playerId,
            nameB: me.name,
            regionB: me.region,
            updatedAt: Date.now()
          };
          await db.update(matches).set({
            playerB: args.playerId,
            nameB: me.name,
            regionB: me.region,
            updatedAt: updated.updatedAt
          }).where(eq(matches.id, match.id));
          if (match.hostId === match.playerA) {
            await beginAnswering(ctx, updated);
          }
          ctx.invalidateQueries();
          return { matchId: match.id, assignedRole: "player", error: null };
        }
      }
      return { matchId: match.id, assignedRole: "spectator", error: null };
    }
  }),
  startMatch: defineAction({
    description: "司会が部屋の対戦を開始する。",
    request: object({ matchId: number2().int(), playerId: playerIdField }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const match = await loadMatch(ctx, args.matchId);
      if (!match)
        return { ok: false, error: "対戦が見つかりません" };
      if (match.hostId !== args.playerId)
        return { ok: false, error: "開始できるのは司会だけです" };
      if (match.phase !== "waiting")
        return { ok: false, error: "すでに開始しています" };
      if (!match.playerA || !match.playerB) {
        return { ok: false, error: "出場者が2人そろうまで待ってください" };
      }
      await beginAnswering(ctx, match);
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  startCpu: defineAction({
    description: "AI芸人ボケ太郎とのCPU対戦を開始する。",
    request: object({ playerId: playerIdField, name: nameField, region: regionField }),
    response: object({ matchId: number2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const now = Date.now();
      await db.delete(queueEntries).where(eq(queueEntries.playerId, args.playerId));
      const inserted = await db.insert(matches).values({
        code: null,
        mode: "cpu",
        hostId: args.playerId,
        playerA: args.playerId,
        playerB: CPU_ID,
        nameA: me.name,
        nameB: CPU_NAME,
        regionA: me.region,
        regionB: CPU_REGION,
        phase: "waiting",
        createdAt: now,
        updatedAt: now
      }).returning();
      const match = inserted[0];
      if (!match)
        throw new Error("対戦の作成に失敗しました");
      await beginAnswering(ctx, match);
      ctx.invalidateQueries();
      return { matchId: match.id };
    }
  }),
  startAiVsAi: defineAction({
    description: "AI芸人同士（ボケ太郎 vs ツッコミ次郎）の対戦を開始し、開始した人は審査員席に座って観戦・判定できる。",
    request: object({ playerId: playerIdField, name: nameField, region: regionField }),
    response: object({ matchId: number2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const now = Date.now();
      await db.delete(queueEntries).where(eq(queueEntries.playerId, args.playerId));
      const inserted = await db.insert(matches).values({
        code: null,
        mode: "aivsai",
        hostId: args.playerId,
        playerA: CPU_ID,
        playerB: CPU2_ID,
        nameA: CPU_NAME,
        nameB: CPU2_NAME,
        regionA: CPU_REGION,
        regionB: CPU_REGION,
        phase: "waiting",
        createdAt: now,
        updatedAt: now
      }).returning();
      const match = inserted[0];
      if (!match)
        throw new Error("対戦の作成に失敗しました");
      await db.insert(judges).values({
        matchId: match.id,
        judgeId: args.playerId,
        name: me.name,
        region: me.region,
        seat: 1,
        createdAt: now
      });
      await beginAnswering(ctx, match);
      ctx.invalidateQueries();
      return { matchId: match.id };
    }
  }),
  getMatch: defineAction({
    description: "対戦の現在状態・投票数・コメント・ラウンド履歴を返す。",
    request: object({ matchId: number2().int(), playerId: playerIdField }),
    response: object({
      match: matchViewSchema.nullable(),
      comments: array(object({
        id: number2(),
        authorHandle: string2(),
        authorName: string2(),
        authorRegion: string2(),
        text: string2(),
        createdAt: number2(),
        isMine: boolean2(),
        muted: boolean2(),
        blocked: boolean2()
      })),
      rounds: array(object({
        round: number2(),
        prompt: string2(),
        promptImage: string2().nullable(),
        answerA: string2(),
        answerB: string2(),
        audioUrlA: string2().nullable(),
        audioUrlB: string2().nullable(),
        votesA: number2(),
        votesB: number2(),
        judgeVotesA: number2(),
        judgeVotesB: number2(),
        pointsA: number2(),
        pointsB: number2(),
        judgeComment: string2()
      })),
      judges: array(object({
        seat: number2(),
        name: string2(),
        region: string2(),
        isMe: boolean2(),
        hasVoted: boolean2(),
        vote: _enum(["a", "b"]).nullable()
      })),
      judgeSeats: number2(),
      minJudges: number2(),
      statsA: statsSchema.nullable(),
      statsB: statsSchema.nullable()
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const raw = await loadMatch(ctx, args.matchId);
      if (!raw)
        return {
          match: null,
          comments: [],
          rounds: [],
          judges: [],
          judgeSeats: JUDGE_SEATS,
          minJudges: MIN_JUDGES,
          statsA: null,
          statsB: null
        };
      const match = await advanceMatch(ctx, raw);
      if ((match.playerA === args.playerId || match.playerB === args.playerId || match.hostId === args.playerId) && match.phase !== "finished" && match.phase !== "cancelled" && Date.now() - match.updatedAt > 60000) {
        await db.update(matches).set({ updatedAt: Date.now() }).where(and(eq(matches.id, match.id), eq(matches.updatedAt, match.updatedAt)));
      }
      const counts = await voteCounts(ctx, match.id, match.round);
      const myVoteRows = await db.select().from(votes).where(and(eq(votes.matchId, match.id), eq(votes.round, match.round), eq(votes.voterId, args.playerId)));
      const commentRows = await db.select().from(comments).where(eq(comments.matchId, match.id)).orderBy(desc(comments.id)).limit(60);
      const roundRows = await db.select().from(rounds).where(eq(rounds.matchId, match.id)).orderBy(asc(rounds.round));
      const judgeSeatRows = await db.select().from(judges).where(eq(judges.matchId, match.id)).orderBy(asc(judges.seat));
      const judgeVoteRows = await db.select().from(votes).where(and(eq(votes.matchId, match.id), eq(votes.round, match.round), eq(votes.kind, "judge")));
      const blockedForViewer = await blockedIdsFor(ctx, args.playerId);
      const muteRows = await db.select().from(matchMutes).where(eq(matchMutes.matchId, match.id));
      const loadStats = async (playerId) => {
        if (!playerId || playerId === CPU_ID || playerId === CPU2_ID)
          return null;
        const rows = await db.select().from(players).where(eq(players.id, playerId));
        const p = rows[0];
        return p ? toStats(p) : null;
      };
      const reveal = match.phase !== "answering" && match.phase !== "waiting";
      const isA = match.playerA === args.playerId;
      const isB = match.playerB === args.playerId;
      const opponentId = isA ? match.playerB : isB ? match.playerA : null;
      const blobUrl = async (key) => key ? await ctx.blobs.getUrl(key) : null;
      const audioUrlA = reveal || isA ? await blobUrl(match.audioKeyA) : null;
      const audioUrlB = reveal || isB ? await blobUrl(match.audioKeyB) : null;
      return {
        match: {
          id: match.id,
          code: match.code,
          mode: match.mode,
          phase: match.phase,
          round: match.round,
          scoreA: match.scoreA,
          scoreB: match.scoreB,
          prompt: match.prompt,
          promptImage: match.promptImage,
          nameA: match.nameA,
          nameB: match.nameB,
          regionA: match.regionA,
          regionB: match.regionB,
          hasPlayerA: match.playerA !== null,
          hasPlayerB: match.playerB !== null,
          isA,
          isB,
          isHost: match.hostId === args.playerId,
          avatarSeedA: match.playerA ? await handleFor(ctx, match.id, match.playerA) : "empty-a",
          avatarSeedB: match.playerB ? await handleFor(ctx, match.id, match.playerB) : "empty-b",
          opponentHandle: opponentId ? await handleFor(ctx, match.id, opponentId) : null,
          opponentName: isA ? match.nameB : isB ? match.nameA : null,
          opponentBlocked: opponentId ? blockedForViewer.has(opponentId) : false,
          answerA: reveal || isA ? match.answerA : null,
          answerB: reveal || isB ? match.answerB : null,
          audioUrlA,
          audioUrlB,
          submittedA: match.answerA !== null && match.answerA !== TIMEOUT_ANSWER,
          submittedB: match.answerB !== null && match.answerB !== TIMEOUT_ANSWER,
          holdingA: match.phase === "answering" && match.answerA === null && match.holdAUntil > Date.now(),
          holdingB: match.phase === "answering" && match.answerB === null && match.holdBUntil > Date.now(),
          answerWindowMs: match.mode === "aivsai" ? 15000 : ANSWER_MS,
          deadlineMs: match.deadlineMs,
          voteWindowMs: voteDuration(match),
          serverNow: Date.now(),
          votesA: counts.a,
          votesB: counts.b,
          judgeVotesA: counts.judgeA,
          judgeVotesB: counts.judgeB,
          myVote: myVoteRows[0]?.choice ?? null,
          winnerSide: match.winnerId === null ? null : match.winnerId === match.playerA ? "a" : "b",
          lastVotesA: match.lastVotesA,
          lastVotesB: match.lastVotesB,
          lastJudgeA: match.lastJudgeA,
          lastJudgeB: match.lastJudgeB,
          lastPointsA: match.lastPointsA,
          lastPointsB: match.lastPointsB,
          lastJudgeComment: match.lastJudgeComment,
          targetScore: TARGET_SCORE,
          maxRounds: MAX_ROUNDS
        },
        comments: await Promise.all(commentRows.filter((c) => c.deleted === 0 && !blockedForViewer.has(c.authorId)).slice().reverse().map(async (c) => ({
          id: c.id,
          authorHandle: await handleFor(ctx, match.id, c.authorId),
          authorName: c.authorName,
          authorRegion: c.authorRegion,
          text: c.text,
          createdAt: c.createdAt,
          isMine: c.authorId === args.playerId,
          muted: muteRows.some((m) => m.playerId === c.authorId),
          blocked: blockedForViewer.has(c.authorId)
        }))),
        rounds: await Promise.all(roundRows.map(async (r) => ({
          round: r.round,
          prompt: r.prompt,
          promptImage: r.promptImage,
          answerA: r.answerA,
          answerB: r.answerB,
          audioUrlA: await blobUrl(r.audioKeyA),
          audioUrlB: await blobUrl(r.audioKeyB),
          votesA: r.votesA,
          votesB: r.votesB,
          judgeVotesA: r.judgeVotesA,
          judgeVotesB: r.judgeVotesB,
          pointsA: r.pointsA,
          pointsB: r.pointsB,
          judgeComment: r.judgeComment
        }))),
        judges: judgeSeatRows.map((j) => ({
          seat: j.seat,
          name: j.name,
          region: j.region,
          isMe: j.judgeId === args.playerId,
          hasVoted: judgeVoteRows.some((v) => v.voterId === j.judgeId),
          vote: match.phase === "round_result" || match.phase === "finished" ? judgeVoteRows.find((v) => v.voterId === j.judgeId)?.choice ?? null : null
        })),
        judgeSeats: JUDGE_SEATS,
        minJudges: MIN_JUDGES,
        statsA: await loadStats(match.playerA),
        statsB: await loadStats(match.playerB)
      };
    }
  }),
  claimAnswerHold: defineAction({
    description: "録音開始・録音停止（文字起こし開始）を申告し、文字起こしと提出前プレビューの間は時間切れ進行を止める。",
    request: object({
      matchId: number2().int(),
      playerId: playerIdField,
      stage: _enum(["recording", "transcribing"])
    }),
    response: object({ ok: boolean2(), holdUntilMs: number2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const match = await loadMatch(ctx, args.matchId);
      if (!match || match.phase !== "answering")
        return { ok: false, holdUntilMs: 0 };
      const isA = match.playerA === args.playerId;
      const isB = match.playerB === args.playerId;
      if (!isA && !isB)
        return { ok: false, holdUntilMs: 0 };
      if (isA && match.answerA !== null || isB && match.answerB !== null) {
        return { ok: false, holdUntilMs: 0 };
      }
      const now = Date.now();
      const wanted = now + (args.stage === "recording" ? 45000 : 40000);
      const holdUntil = Math.min(match.deadlineMs + HOLD_MAX_AFTER_DEADLINE_MS, wanted);
      const current = isA ? match.holdAUntil : match.holdBUntil;
      if (holdUntil <= current)
        return { ok: true, holdUntilMs: current };
      await db.update(matches).set(isA ? { holdAUntil: holdUntil } : { holdBUntil: holdUntil }).where(and(eq(matches.id, match.id), eq(matches.phase, "answering")));
      return { ok: true, holdUntilMs: holdUntil };
    }
  }),
  prepareCpuAnswer: defineAction({
    description: "AI芸人の回答を回答フェーズ中に事前生成して伏せておく。締切前に生成を終え、AI側が時間切れにならないようにする。",
    request: object({ matchId: number2().int(), playerId: playerIdField }),
    response: object({ ok: boolean2() }),
    privileged: [privilegedContracts.synthesizeSpeech],
    async handler(ctx, args) {
      const db = ctx.db();
      const match = await loadMatch(ctx, args.matchId);
      if (!match || match.mode !== "cpu" && match.mode !== "aivsai" || match.phase !== "answering") {
        return { ok: false };
      }
      if (match.mode === "cpu" && match.playerA !== args.playerId) {
        return { ok: false };
      }
      if (match.mode === "cpu" && (match.cpuAnswer || match.answerB)) {
        return { ok: true };
      }
      if (match.mode === "aivsai" && match.cpuAnswer && match.cpuAnswerA) {
        return { ok: true };
      }
      const now = Date.now();
      if (now - match.cpuGeneratingAt < 12000)
        return { ok: true };
      const claimed = await db.update(matches).set({ cpuGeneratingAt: now }).where(and(eq(matches.id, match.id), eq(matches.round, match.round), eq(matches.phase, "answering"), eq(matches.cpuGeneratingAt, match.cpuGeneratingAt))).returning();
      if (claimed.length === 0)
        return { ok: true };
      if (match.mode === "aivsai") {
        const [answerA, answerB] = await Promise.all([
          generateCpuAnswer(ctx, match, "boketaro"),
          generateCpuAnswer(ctx, match, "tsukkomi")
        ]);
        const [voiceA, voiceB] = await Promise.all([
          synthesizeCpuVoice(ctx, match, answerA, "boketaro"),
          synthesizeCpuVoice(ctx, match, answerB, "tsukkomi")
        ]);
        const ready = {
          ...match,
          answerA,
          answerB,
          audioKeyA: voiceA?.key ?? null,
          audioKeyB: voiceB?.key ?? null,
          audioDurAMs: voiceA?.durationMs ?? 0,
          audioDurBMs: voiceB?.durationMs ?? 0
        };
        const tooEarly = Date.now() < match.deadlineMs - 1e4;
        await db.update(matches).set({
          cpuAnswerA: answerA,
          cpuAudioKeyA: voiceA?.key ?? null,
          cpuAudioDurAMs: voiceA?.durationMs ?? 0,
          cpuAnswer: answerB,
          cpuAudioKey: voiceB?.key ?? null,
          cpuAudioDurMs: voiceB?.durationMs ?? 0,
          ...tooEarly ? {} : {
            answerA,
            answerB,
            audioKeyA: ready.audioKeyA,
            audioKeyB: ready.audioKeyB,
            audioDurAMs: ready.audioDurAMs,
            audioDurBMs: ready.audioDurBMs,
            phase: "voting",
            deadlineMs: Date.now() + voteDuration(ready)
          },
          updatedAt: Date.now()
        }).where(and(eq(matches.id, match.id), eq(matches.round, match.round), eq(matches.phase, "answering")));
        ctx.invalidateQueries();
        return { ok: true };
      }
      const answer = await generateCpuAnswer(ctx, match);
      const voice = await synthesizeCpuVoice(ctx, match, answer);
      await db.update(matches).set({
        cpuAnswer: answer,
        cpuAudioKey: voice?.key ?? null,
        cpuAudioDurMs: voice?.durationMs ?? 0
      }).where(and(eq(matches.id, match.id), eq(matches.round, match.round)));
      return { ok: true };
    }
  }),
  submitAnswer: defineAction({
    description: "声だけの回答を提出する。録音データと文字起こしが必須で、textが空なら提出前にサーバー側で文字起こしし、それでも空なら提出を止める。CPU対戦ではプレイヤーの提出と同タイミングでAI側の回答も確定し（事前生成が間に合えばそれ、無ければ予備回答）、生成待ちなしで投票フェーズへ進む。",
    request: object({
      matchId: number2().int(),
      playerId: playerIdField,
      text: string2().trim().max(200, "文字起こしは200文字までです").default(""),
      audioBase64: string2().max(2800000).optional(),
      audioMimeType: _enum(["audio/webm", "audio/mp4", "audio/ogg", "audio/mpeg", "audio/wav", "audio/x-m4a"]).optional(),
      audioDurationMs: number2().int().min(0).max(30000).optional()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    privileged: [
      privilegedContracts.transcribeAudio,
      privilegedContracts.synthesizeSpeech
    ],
    async handler(ctx, args) {
      const db = ctx.db();
      const raw = await loadMatch(ctx, args.matchId);
      if (!raw)
        return { ok: false, error: "対戦が見つかりません" };
      const match = raw;
      const isA = match.playerA === args.playerId;
      const isB = match.playerB === args.playerId;
      if (!isA && !isB)
        return { ok: false, error: "出場者だけが回答できます" };
      const myAnswer = isA ? match.answerA : match.answerB;
      const rescuable = match.phase === "voting" && (myAnswer === null || myAnswer === TIMEOUT_ANSWER);
      if (match.phase !== "answering" && !rescuable) {
        return {
          ok: false,
          error: match.phase === "judging" || match.phase === "round_result" ? "判定が始まってしまいました。次のお題でリベンジ！" : "いまは回答できません"
        };
      }
      if (myAnswer !== null && myAnswer !== TIMEOUT_ANSWER) {
        return { ok: false, error: "すでに提出済みです" };
      }
      if (!args.audioBase64 || !args.audioMimeType) {
        return { ok: false, error: "回答は声だけです。マイクで録音してから提出してください" };
      }
      const now = Date.now();
      const cleanTranscriptText = (value) => value.replace(/[ \t　]+/g, " ").replace(/([\u3040-\u30ff\u3400-\u9fff々ー、。！？]) (?=[\u3040-\u30ff\u3400-\u9fff々ー、。！？])/g, "$1").trim().slice(0, 200);
      let effectiveTranscript = cleanTranscriptText(args.text);
      if (!effectiveTranscript) {
        let transcribed = await transcribeOnServer(ctx, args.playerId, args.audioBase64, args.audioMimeType);
        for (let attempt = 0;attempt < 2 && !transcribed.ok; attempt += 1) {
          await new Promise((resolve) => setTimeout(resolve, 2500));
          transcribed = await transcribeOnServer(ctx, args.playerId, args.audioBase64, args.audioMimeType);
        }
        if (transcribed.ok && transcribed.text.trim()) {
          effectiveTranscript = cleanTranscriptText(transcribed.text);
        }
        if (!effectiveTranscript) {
          return { ok: false, error: TRANSCRIPT_REQUIRED_ERROR };
        }
      }
      const cleanTranscript = effectiveTranscript;
      let answerA = isA ? cleanTranscript : match.answerA;
      let answerB = isB ? cleanTranscript : match.answerB;
      let audioKeyA = match.audioKeyA;
      let audioKeyB = match.audioKeyB;
      let audioDurAMs = match.audioDurAMs;
      let audioDurBMs = match.audioDurBMs;
      if (match.mode === "cpu" && isA && answerB === TIMEOUT_ANSWER) {
        answerB = match.cpuAnswer;
        if (match.cpuAnswer) {
          audioKeyB = match.cpuAudioKey;
          audioDurBMs = match.cpuAudioDurMs;
        }
      }
      if (match.mode === "cpu" && isA && answerB === null) {
        if (match.cpuAnswer) {
          answerB = match.cpuAnswer;
          audioKeyB = match.cpuAudioKey;
          audioDurBMs = match.cpuAudioDurMs;
        } else {
          answerB = cpuFallback();
        }
      }
      if (args.audioBase64 && args.audioMimeType) {
        const binary = atob(args.audioBase64);
        if (binary.length > 2000000) {
          return { ok: false, error: "音声データが大きすぎます。短く録り直してください" };
        }
        const bytes = new Uint8Array(binary.length);
        for (let i = 0;i < binary.length; i += 1)
          bytes[i] = binary.charCodeAt(i);
        const ext = args.audioMimeType === "audio/mp4" || args.audioMimeType === "audio/x-m4a" ? "m4a" : args.audioMimeType === "audio/ogg" ? "ogg" : args.audioMimeType === "audio/mpeg" ? "mp3" : args.audioMimeType === "audio/wav" ? "wav" : "webm";
        const key = `answers/${match.id}/round-${match.round}-${isA ? "a" : "b"}-${now}.${ext}`;
        await ctx.blobs.put(key, bytes, { contentType: args.audioMimeType });
        const durMs = Math.min(30000, Math.max(0, args.audioDurationMs ?? 0));
        if (isA) {
          audioKeyA = key;
          audioDurAMs = durMs;
        } else {
          audioKeyB = key;
          audioDurBMs = durMs;
        }
      }
      {
        const earlyBothIn = answerA !== null && answerB !== null;
        const earlyMatch = {
          ...match,
          answerA,
          answerB,
          audioKeyA,
          audioKeyB,
          audioDurAMs,
          audioDurBMs
        };
        await db.update(matches).set({
          answerA,
          answerB,
          audioKeyA,
          audioKeyB,
          audioDurAMs,
          audioDurBMs,
          phase: earlyBothIn ? "voting" : match.phase,
          deadlineMs: earlyBothIn ? Date.now() + voteDuration(earlyMatch) : match.deadlineMs,
          updatedAt: Date.now()
        }).where(and(eq(matches.id, match.id), eq(matches.round, match.round), inArray(matches.phase, ["answering", "voting"])));
        ctx.invalidateQueries();
      }
      const bothIn = answerA !== null && answerB !== null;
      const updatedMatch = {
        ...match,
        answerA,
        answerB,
        audioKeyA,
        audioKeyB,
        audioDurAMs,
        audioDurBMs
      };
      const written = await db.update(matches).set({
        answerA,
        answerB,
        audioKeyA,
        audioKeyB,
        audioDurAMs,
        audioDurBMs,
        cpuAnswer: match.mode === "cpu" ? answerB ?? match.cpuAnswer : match.cpuAnswer,
        cpuAudioKey: match.mode === "cpu" ? audioKeyB ?? match.cpuAudioKey : match.cpuAudioKey,
        cpuAudioDurMs: match.mode === "cpu" ? audioDurBMs : match.cpuAudioDurMs,
        phase: bothIn ? "voting" : match.phase,
        deadlineMs: bothIn ? Date.now() + voteDuration(updatedMatch) : match.deadlineMs,
        updatedAt: Date.now()
      }).where(and(eq(matches.id, match.id), eq(matches.round, match.round), inArray(matches.phase, ["answering", "voting"]))).returning();
      if (written.length === 0) {
        return { ok: false, error: "判定が始まってしまいました。次のお題でリベンジ！" };
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  joinJudge: defineAction({
    description: "審査員席（5席）に座る。審査員が3人に満たない場合はAI審査員が補う。",
    request: object({
      matchId: number2().int(),
      playerId: playerIdField,
      name: nameField,
      region: regionField
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      seat: number2().nullable()
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const raw = await loadMatch(ctx, args.matchId);
      if (!raw)
        return { ok: false, error: "対戦が見つかりません", seat: null };
      const match = await advanceMatch(ctx, raw);
      if (match.phase === "finished" || match.phase === "cancelled") {
        return { ok: false, error: "この対戦は終了しています", seat: null };
      }
      if (match.playerA === args.playerId || match.playerB === args.playerId) {
        return { ok: false, error: "出場者は審査員になれません", seat: null };
      }
      const seats = await db.select().from(judges).where(eq(judges.matchId, match.id)).orderBy(asc(judges.seat));
      const mine = seats.find((j) => j.judgeId === args.playerId);
      if (mine)
        return { ok: true, error: null, seat: mine.seat };
      if (seats.length >= JUDGE_SEATS) {
        return { ok: false, error: "審査員席は満席です。観客投票で参加してください", seat: null };
      }
      const usedSeats = new Set(seats.map((j) => j.seat));
      let seat = 1;
      while (usedSeats.has(seat))
        seat += 1;
      await db.insert(judges).values({
        matchId: match.id,
        judgeId: args.playerId,
        name: me.name,
        region: me.region,
        seat,
        createdAt: Date.now()
      });
      await db.update(matches).set({ updatedAt: Date.now() }).where(eq(matches.id, match.id));
      ctx.invalidateQueries();
      return { ok: true, error: null, seat };
    }
  }),
  vote: defineAction({
    description: "観客として面白かった方の回答に投票する（投票中は変更可能）。",
    request: object({
      matchId: number2().int(),
      playerId: playerIdField,
      name: nameField,
      region: regionField,
      choice: _enum(["a", "b"])
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      votesA: number2(),
      votesB: number2()
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const raw = await loadMatch(ctx, args.matchId);
      if (!raw)
        return { ok: false, error: "対戦が見つかりません", votesA: 0, votesB: 0 };
      const match = await advanceMatch(ctx, raw);
      if (match.phase !== "voting") {
        const counts = await voteCounts(ctx, match.id, match.round);
        return { ok: false, error: "いまは投票できません", votesA: counts.a, votesB: counts.b };
      }
      if (match.playerA === args.playerId || match.playerB === args.playerId) {
        const counts = await voteCounts(ctx, match.id, match.round);
        return {
          ok: false,
          error: "出場者は投票できません。観客の判定を待ちましょう",
          votesA: counts.a,
          votesB: counts.b
        };
      }
      const judgeSeat = await db.select().from(judges).where(and(eq(judges.matchId, match.id), eq(judges.judgeId, args.playerId)));
      const kind = judgeSeat.length > 0 ? "judge" : "audience";
      const existing = await db.select().from(votes).where(and(eq(votes.matchId, match.id), eq(votes.round, match.round), eq(votes.voterId, args.playerId)));
      if (existing[0]) {
        await db.update(votes).set({ choice: args.choice, kind }).where(eq(votes.id, existing[0].id));
      } else {
        await db.insert(votes).values({
          matchId: match.id,
          round: match.round,
          voterId: args.playerId,
          kind,
          choice: args.choice,
          createdAt: Date.now()
        });
      }
      await db.update(matches).set({ updatedAt: Date.now() }).where(eq(matches.id, match.id));
      const counts = await voteCounts(ctx, match.id, match.round);
      ctx.invalidateQueries();
      return { ok: true, error: null, votesA: counts.a, votesB: counts.b };
    }
  }),
  finalizeRound: defineAction({
    description: "投票を締め切ってラウンド結果を確定する。観客投票がなければAI審査員が判定する。",
    request: object({ matchId: number2().int(), playerId: playerIdField }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const raw = await loadMatch(ctx, args.matchId);
      if (!raw)
        return { ok: false, error: "対戦が見つかりません" };
      const match = await advanceMatch(ctx, raw);
      if (match.phase !== "voting")
        return { ok: true, error: null };
      const now = Date.now();
      const revealEndsAt = match.deadlineMs - VOTE_BASE_MS;
      const canCloseEarly = match.mode === "cpu" && match.playerA === args.playerId || match.hostId === args.playerId && now >= revealEndsAt;
      if (now < match.deadlineMs && !canCloseEarly) {
        return {
          ok: false,
          error: match.hostId === args.playerId && now < revealEndsAt ? "両方の発表が終わってから締め切れます" : "まだ投票受付中です"
        };
      }
      await finalizeVotingRound(ctx, match);
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  nextRound: defineAction({
    description: "結果表示をスキップして次のお題へ進む（出場者・司会のみ）。",
    request: object({ matchId: number2().int(), playerId: playerIdField }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const raw = await loadMatch(ctx, args.matchId);
      if (!raw)
        return { ok: false };
      const match = await advanceMatch(ctx, raw);
      if (match.phase !== "round_result")
        return { ok: true };
      const allowed = match.playerA === args.playerId || match.playerB === args.playerId || match.hostId === args.playerId;
      if (!allowed)
        return { ok: false };
      await startNextRound(ctx, match);
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  postComment: defineAction({
    description: "観戦コメントを投稿する。",
    request: object({
      matchId: number2().int(),
      playerId: playerIdField,
      name: nameField,
      region: regionField,
      text: string2().trim().min(1, "コメントを入力してください").max(100, "コメントは100文字までです")
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const me = await upsertPlayer(ctx, args.playerId, args.name, { region: args.region });
      const match = await loadMatch(ctx, args.matchId);
      if (!match)
        return { ok: false, error: "対戦が見つかりません" };
      if (containsNgWord(args.text)) {
        return {
          ok: false,
          error: "そのコメントは投稿できません。個人情報や連絡先の交換、強い言葉は避けてください"
        };
      }
      const muteRows = await db.select().from(matchMutes).where(and(eq(matchMutes.matchId, args.matchId), eq(matchMutes.playerId, args.playerId)));
      if (muteRows.length > 0) {
        return { ok: false, error: "司会によりこの部屋ではコメントが制限されています" };
      }
      const recent = await db.select().from(comments).where(eq(comments.authorId, args.playerId)).orderBy(desc(comments.id)).limit(1);
      const last = recent[0];
      if (last && Date.now() - last.createdAt < 800) {
        return { ok: false, error: "少し間隔をあけて投稿してください" };
      }
      await db.insert(comments).values({
        matchId: args.matchId,
        authorId: args.playerId,
        authorName: me.name,
        authorRegion: me.region,
        text: args.text.trim(),
        createdAt: Date.now()
      });
      await db.update(matches).set({ updatedAt: Date.now() }).where(eq(matches.id, args.matchId));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  reportPlayer: defineAction({
    description: "不適切な言動を通報する。通報した相手はそのままブロックもできる。",
    request: object({
      playerId: playerIdField,
      playerSecret: string2().min(16).max(128),
      targetHandle: string2().min(8).max(64),
      matchId: number2().int(),
      reason: _enum(["abuse", "personal_info", "spam", "other"]),
      detail: string2().trim().max(200).default(""),
      blockToo: boolean2().default(false)
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db();
      if (!await verifyPlayerSecret(ctx, args.playerId, args.playerSecret)) {
        return { ok: false, error: "本人確認ができませんでした" };
      }
      const match = await loadMatch(ctx, args.matchId);
      if (!match)
        return { ok: false, error: "対戦が見つかりません" };
      const targetId = await resolveHandle(ctx, match, args.targetHandle);
      if (!targetId)
        return { ok: false, error: "通報の対象が見つかりません" };
      if (targetId === args.playerId) {
        return { ok: false, error: "自分自身は通報できません" };
      }
      if (targetId === CPU_ID) {
        return { ok: false, error: "AI芸人は通報の対象外です" };
      }
      const recent = await db.select().from(reports).where(and(eq(reports.reporterId, args.playerId), eq(reports.targetId, targetId))).orderBy(desc(reports.id)).limit(1);
      const last = recent[0];
      if (last && Date.now() - last.createdAt < 60 * 60000) {
        return { ok: false, error: "この相手はすでに通報済みです。ありがとうございます" };
      }
      await db.insert(reports).values({
        reporterId: args.playerId,
        targetId,
        matchId: args.matchId,
        reason: args.reason,
        detail: args.detail,
        createdAt: Date.now()
      });
      if (args.blockToo) {
        const existing = await db.select().from(blocks).where(and(eq(blocks.blockerId, args.playerId), eq(blocks.blockedId, targetId)));
        if (existing.length === 0) {
          await db.insert(blocks).values({
            blockerId: args.playerId,
            blockedId: targetId,
            createdAt: Date.now()
          });
        }
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  blockPlayer: defineAction({
    description: "相手をブロックする。ブロックした相手とはマッチせず、コメントも表示されなくなる。",
    request: object({
      playerId: playerIdField,
      playerSecret: string2().min(16).max(128),
      targetHandle: string2().min(8).max(64),
      matchId: number2().int()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db();
      if (!await verifyPlayerSecret(ctx, args.playerId, args.playerSecret)) {
        return { ok: false, error: "本人確認ができませんでした" };
      }
      const match = await loadMatch(ctx, args.matchId);
      if (!match)
        return { ok: false, error: "対戦が見つかりません" };
      const targetId = await resolveHandle(ctx, match, args.targetHandle);
      if (!targetId)
        return { ok: false, error: "ブロックの対象が見つかりません" };
      if (targetId === args.playerId) {
        return { ok: false, error: "自分自身はブロックできません" };
      }
      if (targetId === CPU_ID) {
        return { ok: false, error: "AI芸人はブロックの対象外です" };
      }
      const existing = await db.select().from(blocks).where(and(eq(blocks.blockerId, args.playerId), eq(blocks.blockedId, targetId)));
      if (existing.length === 0) {
        await db.insert(blocks).values({
          blockerId: args.playerId,
          blockedId: targetId,
          createdAt: Date.now()
        });
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  unblockPlayer: defineAction({
    description: "ブロックを解除する。",
    request: object({
      playerId: playerIdField,
      playerSecret: string2().min(16).max(128),
      targetHandle: string2().min(8).max(64),
      matchId: number2().int()
    }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      if (!await verifyPlayerSecret(ctx, args.playerId, args.playerSecret)) {
        return { ok: false };
      }
      const match = await loadMatch(ctx, args.matchId);
      if (!match)
        return { ok: false };
      const targetId = await resolveHandle(ctx, match, args.targetHandle);
      if (!targetId)
        return { ok: false };
      await db.delete(blocks).where(and(eq(blocks.blockerId, args.playerId), eq(blocks.blockedId, targetId)));
      ctx.invalidateQueries();
      return { ok: true };
    }
  }),
  deleteComment: defineAction({
    description: "コメントを削除する（司会、または投稿者本人だけ）。",
    request: object({
      matchId: number2().int(),
      playerId: playerIdField,
      playerSecret: string2().min(16).max(128),
      commentId: number2().int()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db();
      if (!await verifyPlayerSecret(ctx, args.playerId, args.playerSecret)) {
        return { ok: false, error: "本人確認ができませんでした" };
      }
      const match = await loadMatch(ctx, args.matchId);
      if (!match)
        return { ok: false, error: "対戦が見つかりません" };
      const rows = await db.select().from(comments).where(and(eq(comments.id, args.commentId), eq(comments.matchId, args.matchId)));
      const comment = rows[0];
      if (!comment)
        return { ok: false, error: "コメントが見つかりません" };
      const isHost = match.hostId === args.playerId;
      if (!isHost && comment.authorId !== args.playerId) {
        return { ok: false, error: "削除できるのは司会か投稿者本人だけです" };
      }
      await db.update(comments).set({ deleted: 1 }).where(eq(comments.id, args.commentId));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  mutePlayer: defineAction({
    description: "司会が部屋内のコメントを制限／解除する。",
    request: object({
      matchId: number2().int(),
      playerId: playerIdField,
      playerSecret: string2().min(16).max(128),
      targetHandle: string2().min(8).max(64),
      muted: boolean2()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db();
      if (!await verifyPlayerSecret(ctx, args.playerId, args.playerSecret)) {
        return { ok: false, error: "本人確認ができませんでした" };
      }
      const match = await loadMatch(ctx, args.matchId);
      if (!match)
        return { ok: false, error: "対戦が見つかりません" };
      if (match.hostId !== args.playerId) {
        return { ok: false, error: "ミュートできるのは司会だけです" };
      }
      const targetId = await resolveHandle(ctx, match, args.targetHandle);
      if (!targetId)
        return { ok: false, error: "ミュートの対象が見つかりません" };
      if (targetId === args.playerId) {
        return { ok: false, error: "自分自身はミュートできません" };
      }
      if (args.muted) {
        const existing = await db.select().from(matchMutes).where(and(eq(matchMutes.matchId, args.matchId), eq(matchMutes.playerId, targetId)));
        if (existing.length === 0) {
          await db.insert(matchMutes).values({
            matchId: args.matchId,
            playerId: targetId,
            createdAt: Date.now()
          });
        }
      } else {
        await db.delete(matchMutes).where(and(eq(matchMutes.matchId, args.matchId), eq(matchMutes.playerId, targetId)));
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  getWarehouse: defineAction({
    description: "大喜利倉庫のお題一覧（カテゴリ・回答数付き）と、いいねが多い回答トップ5を返す。",
    request: object({ playerId: playerIdField }),
    response: object({
      prompts: array(object({
        id: string2(),
        kind: string2(),
        kindLabel: string2(),
        text: string2(),
        image: string2().nullable(),
        answerCount: number2(),
        topLikes: number2()
      })),
      top5: array(object({
        answerId: number2(),
        promptId: string2(),
        promptText: string2(),
        promptImage: string2().nullable(),
        text: string2(),
        name: string2(),
        region: string2(),
        likes: number2(),
        audioUrl: string2().nullable(),
        audioDurMs: number2(),
        likedByMe: boolean2(),
        isMine: boolean2(),
        createdAt: number2()
      }))
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const rows = await db.select({
        promptId: warehouseAnswers.promptId,
        likesCount: warehouseAnswers.likesCount
      }).from(warehouseAnswers).where(eq(warehouseAnswers.deleted, 0));
      const counts = new Map;
      for (const row of rows) {
        const entry = counts.get(row.promptId) ?? { count: 0, topLikes: 0 };
        entry.count += 1;
        entry.topLikes = Math.max(entry.topLikes, row.likesCount);
        counts.set(row.promptId, entry);
      }
      const topRows = await db.select().from(warehouseAnswers).where(and(eq(warehouseAnswers.deleted, 0), gt(warehouseAnswers.likesCount, 0))).orderBy(desc(warehouseAnswers.likesCount), desc(warehouseAnswers.id)).limit(5);
      const myLikes = await db.select({ answerId: warehouseLikes.answerId }).from(warehouseLikes).where(eq(warehouseLikes.playerId, args.playerId));
      const likedIds = new Set(myLikes.map((l) => l.answerId));
      const top5 = await Promise.all(topRows.map(async (row) => {
        const def = PROMPTS.find((p) => p.id === row.promptId);
        return {
          answerId: row.id,
          promptId: row.promptId,
          promptText: def?.text ?? "",
          promptImage: def?.image ?? null,
          text: row.text,
          name: row.authorName,
          region: row.authorRegion,
          likes: row.likesCount,
          audioUrl: row.audioKey ? await ctx.blobs.getUrl(row.audioKey) : null,
          audioDurMs: row.audioDurMs,
          likedByMe: likedIds.has(row.id),
          isMine: row.authorId === args.playerId,
          createdAt: row.createdAt
        };
      }));
      return {
        prompts: PROMPTS.map((p) => ({
          id: p.id,
          kind: p.kind,
          kindLabel: PROMPT_KIND_LABELS[p.kind],
          text: p.text,
          image: p.image ?? null,
          answerCount: counts.get(p.id)?.count ?? 0,
          topLikes: counts.get(p.id)?.topLikes ?? 0
        })),
        top5
      };
    }
  }),
  getWarehousePrompt: defineAction({
    description: "大喜利倉庫の1つのお題と、その回答一覧（いいね順または新着順）を返す。",
    request: object({
      playerId: playerIdField,
      promptId: string2().min(1).max(80),
      sort: _enum(["likes", "new"]).default("likes")
    }),
    response: object({
      prompt: object({
        id: string2(),
        kind: string2(),
        kindLabel: string2(),
        text: string2(),
        image: string2().nullable()
      }).nullable(),
      answers: array(object({
        answerId: number2(),
        text: string2(),
        name: string2(),
        region: string2(),
        likes: number2(),
        audioUrl: string2().nullable(),
        audioDurMs: number2(),
        likedByMe: boolean2(),
        isMine: boolean2(),
        createdAt: number2()
      }))
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const def = PROMPTS.find((p) => p.id === args.promptId);
      if (!def)
        return { prompt: null, answers: [] };
      const rows = await db.select().from(warehouseAnswers).where(and(eq(warehouseAnswers.promptId, args.promptId), eq(warehouseAnswers.deleted, 0))).orderBy(...args.sort === "likes" ? [desc(warehouseAnswers.likesCount), desc(warehouseAnswers.id)] : [desc(warehouseAnswers.id)]).limit(100);
      const myLikes = await db.select({ answerId: warehouseLikes.answerId }).from(warehouseLikes).where(eq(warehouseLikes.playerId, args.playerId));
      const likedIds = new Set(myLikes.map((l) => l.answerId));
      const answers = await Promise.all(rows.map(async (row) => ({
        answerId: row.id,
        text: row.text,
        name: row.authorName,
        region: row.authorRegion,
        likes: row.likesCount,
        audioUrl: row.audioKey ? await ctx.blobs.getUrl(row.audioKey) : null,
        audioDurMs: row.audioDurMs,
        likedByMe: likedIds.has(row.id),
        isMine: row.authorId === args.playerId,
        createdAt: row.createdAt
      })));
      return {
        prompt: {
          id: def.id,
          kind: def.kind,
          kindLabel: PROMPT_KIND_LABELS[def.kind],
          text: def.text,
          image: def.image ?? null
        },
        answers
      };
    }
  }),
  postWarehouseAnswer: defineAction({
    description: "大喜利倉庫のお題に回答を投稿する。声＋文字起こし、または文字だけでも投稿できる。声だけで文字が空ならサーバー側で文字起こしする。",
    request: object({
      playerId: playerIdField,
      name: nameField,
      region: regionField,
      promptId: string2().min(1).max(80),
      text: string2().trim().max(200, "回答は200文字までです").default(""),
      audioBase64: string2().max(2800000).optional(),
      audioMimeType: audioMimeField.optional(),
      audioDurationMs: number2().int().min(0).max(30000).optional()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      answerId: number2().nullable()
    }),
    privileged: [privilegedContracts.transcribeAudio],
    async handler(ctx, args) {
      const db = ctx.db();
      const def = PROMPTS.find((p) => p.id === args.promptId);
      if (!def)
        return { ok: false, error: "お題が見つかりません", answerId: null };
      const me = await upsertPlayer(ctx, args.playerId, args.name, {
        region: args.region
      });
      let text = args.text.replace(/\s+/g, " ").trim().slice(0, 200);
      const hasAudio = Boolean(args.audioBase64 && args.audioMimeType);
      if (!text && !hasAudio) {
        return {
          ok: false,
          error: "回答を声で録音するか、文字で入れてください",
          answerId: null
        };
      }
      if (text && containsNgWord(text)) {
        return {
          ok: false,
          error: "その回答は投稿できません。個人情報や連絡先の交換、強い言葉は避けてください",
          answerId: null
        };
      }
      const recent = await db.select({ createdAt: warehouseAnswers.createdAt }).from(warehouseAnswers).where(eq(warehouseAnswers.authorId, args.playerId)).orderBy(desc(warehouseAnswers.id)).limit(1);
      if (recent[0] && Date.now() - recent[0].createdAt < 1e4) {
        return {
          ok: false,
          error: "少し間隔をあけて投稿してください",
          answerId: null
        };
      }
      if (!text && hasAudio && args.audioBase64 && args.audioMimeType) {
        const transcribed = await transcribeOnServer(ctx, args.playerId, args.audioBase64, args.audioMimeType);
        if (transcribed.ok)
          text = transcribed.text;
      }
      let audioKey = null;
      let audioDurMs = 0;
      if (hasAudio && args.audioBase64 && args.audioMimeType) {
        const binary = atob(args.audioBase64);
        if (binary.length > 2000000) {
          return {
            ok: false,
            error: "音声データが大きすぎます。短く録り直してください",
            answerId: null
          };
        }
        const bytes = new Uint8Array(binary.length);
        for (let i = 0;i < binary.length; i += 1)
          bytes[i] = binary.charCodeAt(i);
        const ext = args.audioMimeType === "audio/mp4" || args.audioMimeType === "audio/x-m4a" ? "m4a" : args.audioMimeType === "audio/ogg" ? "ogg" : args.audioMimeType === "audio/mpeg" ? "mp3" : args.audioMimeType === "audio/wav" ? "wav" : "webm";
        audioKey = `warehouse/${args.promptId}/${Date.now()}-${Math.floor(Math.random() * 1e9)}.${ext}`;
        await ctx.blobs.put(audioKey, bytes, { contentType: args.audioMimeType });
        audioDurMs = Math.min(25000, Math.max(0, args.audioDurationMs ?? 0));
      }
      const inserted = await db.insert(warehouseAnswers).values({
        promptId: args.promptId,
        authorId: args.playerId,
        authorName: me.name,
        authorRegion: me.region,
        text,
        audioKey,
        audioDurMs,
        likesCount: 0,
        deleted: 0,
        createdAt: Date.now()
      }).returning({ id: warehouseAnswers.id });
      ctx.invalidateQueries();
      return { ok: true, error: null, answerId: inserted[0]?.id ?? null };
    }
  }),
  toggleWarehouseLike: defineAction({
    description: "大喜利倉庫の回答にいいねを付ける／外す。",
    request: object({
      playerId: playerIdField,
      answerId: number2().int()
    }),
    response: object({
      ok: boolean2(),
      error: string2().nullable(),
      liked: boolean2(),
      likes: number2()
    }),
    async handler(ctx, args) {
      const db = ctx.db();
      const rows = await db.select().from(warehouseAnswers).where(eq(warehouseAnswers.id, args.answerId));
      const answer = rows[0];
      if (!answer || answer.deleted === 1) {
        return { ok: false, error: "回答が見つかりません", liked: false, likes: 0 };
      }
      if (answer.authorId === args.playerId) {
        return {
          ok: false,
          error: "自分の回答にはいいねできません",
          liked: false,
          likes: answer.likesCount
        };
      }
      const existing = await db.select().from(warehouseLikes).where(and(eq(warehouseLikes.answerId, args.answerId), eq(warehouseLikes.playerId, args.playerId)));
      let liked;
      if (existing.length > 0) {
        await db.delete(warehouseLikes).where(and(eq(warehouseLikes.answerId, args.answerId), eq(warehouseLikes.playerId, args.playerId)));
        liked = false;
      } else {
        await db.insert(warehouseLikes).values({
          answerId: args.answerId,
          playerId: args.playerId,
          createdAt: Date.now()
        });
        liked = true;
      }
      const all = await db.select({ id: warehouseLikes.id }).from(warehouseLikes).where(eq(warehouseLikes.answerId, args.answerId));
      await db.update(warehouseAnswers).set({ likesCount: all.length }).where(eq(warehouseAnswers.id, args.answerId));
      ctx.invalidateQueries();
      return { ok: true, error: null, liked, likes: all.length };
    }
  }),
  deleteWarehouseAnswer: defineAction({
    description: "大喜利倉庫に投稿した自分の回答を削除する。",
    request: object({
      playerId: playerIdField,
      answerId: number2().int()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const rows = await db.select().from(warehouseAnswers).where(eq(warehouseAnswers.id, args.answerId));
      const answer = rows[0];
      if (!answer)
        return { ok: false, error: "回答が見つかりません" };
      if (answer.authorId !== args.playerId) {
        return { ok: false, error: "自分の回答だけ削除できます" };
      }
      await db.update(warehouseAnswers).set({ deleted: 1 }).where(eq(warehouseAnswers.id, args.answerId));
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  reportWarehouseAnswer: defineAction({
    description: "大喜利倉庫の不適切な回答を通報する。3人から通報された回答は自動で非表示になる。",
    request: object({
      playerId: playerIdField,
      answerId: number2().int()
    }),
    response: object({ ok: boolean2(), error: string2().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const rows = await db.select().from(warehouseAnswers).where(eq(warehouseAnswers.id, args.answerId));
      const answer = rows[0];
      if (!answer || answer.deleted === 1) {
        return { ok: false, error: "回答が見つかりません" };
      }
      if (answer.authorId === args.playerId) {
        return { ok: false, error: "自分の回答は削除ボタンから消せます" };
      }
      const existing = await db.select().from(warehouseReports).where(and(eq(warehouseReports.answerId, args.answerId), eq(warehouseReports.playerId, args.playerId)));
      if (existing.length === 0) {
        await db.insert(warehouseReports).values({
          answerId: args.answerId,
          playerId: args.playerId,
          createdAt: Date.now()
        });
      }
      const all = await db.select({ id: warehouseReports.id }).from(warehouseReports).where(eq(warehouseReports.answerId, args.answerId));
      if (all.length >= 3) {
        await db.update(warehouseAnswers).set({ deleted: 1 }).where(eq(warehouseAnswers.id, args.answerId));
      }
      ctx.invalidateQueries();
      return { ok: true, error: null };
    }
  }),
  transcribeAnswer: defineAction({
    description: "録音した回答音声をサーバー側で文字起こしして返す。ブラウザの音声認識が使えない環境（iOSアプリ内ブラウザ等）でも提出前プレビューに文字が入るようにするための経路。対戦中はmatchIdを付け、大喜利倉庫への投稿では付けない。",
    request: object({
      matchId: number2().int().optional(),
      playerId: playerIdField,
      audioBase64: string2().min(100).max(2800000),
      audioMimeType: audioMimeField
    }),
    response: object({
      ok: boolean2(),
      text: string2(),
      error: string2().nullable()
    }),
    privileged: [privilegedContracts.transcribeAudio],
    async handler(ctx, args) {
      if (args.matchId !== undefined) {
        const raw = await loadMatch(ctx, args.matchId);
        if (!raw)
          return { ok: false, text: "", error: "対戦が見つかりません" };
        const match = raw;
        const isA = match.playerA === args.playerId;
        const isB = match.playerB === args.playerId;
        if (!isA && !isB) {
          return { ok: false, text: "", error: "出場者だけが文字起こしできます" };
        }
        if (match.phase === "answering") {
          const db = ctx.db();
          const holdUntil = Math.min(match.deadlineMs + HOLD_MAX_AFTER_DEADLINE_MS, Date.now() + 60000);
          const current = isA ? match.holdAUntil : match.holdBUntil;
          if (holdUntil > current) {
            await db.update(matches).set(isA ? { holdAUntil: holdUntil } : { holdBUntil: holdUntil }).where(and(eq(matches.id, match.id), eq(matches.phase, "answering")));
          }
        } else if (match.phase !== "voting") {
          return { ok: false, text: "", error: "いまは回答フェーズではありません" };
        }
      }
      return transcribeOnServer(ctx, args.playerId, args.audioBase64, args.audioMimeType);
    }
  }),
  leaveMatch: defineAction({
    description: "対戦から離脱する。対戦中の出場者が離脱すると不戦敗になる。",
    request: object({ matchId: number2().int(), playerId: playerIdField }),
    response: object({ ok: boolean2() }),
    async handler(ctx, args) {
      const db = ctx.db();
      const raw = await loadMatch(ctx, args.matchId);
      if (!raw)
        return { ok: true };
      const match = await advanceMatch(ctx, raw);
      if (match.phase === "waiting") {
        if (match.hostId === args.playerId && match.playerA !== args.playerId) {
          await db.update(matches).set({ phase: "cancelled", updatedAt: Date.now() }).where(eq(matches.id, match.id));
        } else if (match.playerA === args.playerId) {
          if (match.hostId === args.playerId) {
            await db.update(matches).set({ phase: "cancelled", updatedAt: Date.now() }).where(eq(matches.id, match.id));
          } else {
            await db.update(matches).set({ playerA: null, nameA: null, regionA: null, updatedAt: Date.now() }).where(eq(matches.id, match.id));
          }
        } else if (match.playerB === args.playerId) {
          await db.update(matches).set({ playerB: null, nameB: null, regionB: null, updatedAt: Date.now() }).where(eq(matches.id, match.id));
        }
      } else if (match.phase === "answering" || match.phase === "voting" || match.phase === "round_result") {
        if (match.playerA === args.playerId && match.playerB) {
          await finishMatch(ctx, match, match.playerB);
        } else if (match.playerB === args.playerId && match.playerA) {
          await finishMatch(ctx, match, match.playerA);
        }
      }
      ctx.invalidateQueries();
      return { ok: true };
    }
  })
};
export {
  Actions
};
