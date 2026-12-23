import { useNavigate, useSearch, type NavigateOptions } from "@tanstack/react-router";
import * as v from "valibot";

type QueryEntries = Record<string, v.OptionalSchema<v.GenericSchema, unknown>>;

type QuerySchema = v.ObjectSchema<QueryEntries, undefined>;

type SetQueryOptions = Pick<NavigateOptions, "replace">;

const parseQuery = <TSchema extends QuerySchema>(
  schema: TSchema,
  search: Record<string, unknown>,
): v.InferOutput<TSchema> => {
  const result = v.safeParse(schema, search);
  if (result.success) {
    return result.output;
  }
  // URL は自由に書き換えられるため、不正な値はエラーにせず未指定として扱う
  const invalidKeys = new Set(result.issues.map((issue) => issue.path?.[0].key));
  const validEntries = Object.entries(search).filter(([key]) => !invalidKeys.has(key));
  return v.parse(schema, Object.fromEntries(validEntries));
};

export const useUrlQuery = <TSchema extends QuerySchema>(schema: TSchema) => {
  const search = useSearch({ strict: false });
  const navigate = useNavigate();

  const query = parseQuery(schema, search);

  const setQuery = (values: Partial<v.InferInput<TSchema>>, options?: SetQueryOptions) => {
    void navigate({ ...options, to: ".", search: (prev) => ({ ...prev, ...values }) });
  };

  return { query, setQuery };
};
