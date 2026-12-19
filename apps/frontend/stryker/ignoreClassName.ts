import type { NodePath } from "@babel/core";
import { PluginKind, declareValuePlugin } from "@stryker-mutator/api/plugin";

export const strykerPlugins = [
  declareValuePlugin(PluginKind.Ignore, "className", {
    shouldIgnore: (path) => {
      const babelPath = path as NodePath;
      return babelPath.isJSXAttribute() &&
        babelPath.get("name").isJSXIdentifier({ name: "className" })
        ? "className は見た目にしか影響しないため"
        : undefined;
    },
  }),
];
