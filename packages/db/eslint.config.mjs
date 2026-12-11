import { baseConfig } from "@42markets/config/eslint/base";

export default [...baseConfig, { ignores: ["generated/**"] }];
