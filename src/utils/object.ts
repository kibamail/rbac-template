type RemoveUndefined<T> = T extends undefined
  ? never
  : T extends object
    ? T extends Array<infer U>
      ? Array<RemoveUndefined<U>>
      : {
          [K in keyof T as T[K] extends undefined ? never : K]: RemoveUndefined<
            T[K]
          >;
        }
    : T;

export function removeUndefined<T>(obj: T): RemoveUndefined<T> {
  if (obj instanceof Date) {
    return obj as RemoveUndefined<T>;
  }

  if (obj === null || typeof obj !== "object") {
    return obj as RemoveUndefined<T>;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => removeUndefined(item)) as RemoveUndefined<T>;
  }

  const result = {} as any;

  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      result[key] = removeUndefined(value);
    }
  }

  return result as RemoveUndefined<T>;
}

type NullToUndefined<T> = T extends null
  ? undefined
  : T extends object
    ? T extends Array<infer U>
      ? Array<NullToUndefined<U>>
      : {
          [K in keyof T]: NullToUndefined<T[K]>;
        }
    : T;

export function nullToUndefined<T>(obj: T): NullToUndefined<T> {
  if (obj === null) {
    return undefined as NullToUndefined<T>;
  }

  if (typeof obj !== "object") {
    return obj as NullToUndefined<T>;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => nullToUndefined(item)) as NullToUndefined<T>;
  }

  const result = {} as any;

  for (const [key, value] of Object.entries(obj)) {
    result[key] = nullToUndefined(value);
  }

  return result as NullToUndefined<T>;
}
