import type { Linter } from "eslint";

export interface CreateConfigOptions {
  tsconfigRootDir: string;
}

export declare function createConfig(options: CreateConfigOptions): Linter.Config[];
