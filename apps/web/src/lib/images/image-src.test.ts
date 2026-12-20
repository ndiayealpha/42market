import { describe, expect, it } from "vitest";

import { isOptimizableSrc } from "./image-src";

describe("isOptimizableSrc", () => {
  it("accepts site-relative paths", () => {
    expect(isOptimizableSrc("/media/public/catalog/abc.jpg")).toBe(true);
    expect(isOptimizableSrc("/stock-carrots.jpg")).toBe(true);
  });

  it("rejects remote, protocol-relative, blob and data sources", () => {
    expect(isOptimizableSrc("https://example.com/a.jpg")).toBe(false);
    expect(isOptimizableSrc("//cdn.example.com/a.jpg")).toBe(false);
    expect(isOptimizableSrc("blob:http://localhost/123")).toBe(false);
    expect(isOptimizableSrc("data:image/png;base64,AAAA")).toBe(false);
  });
});
