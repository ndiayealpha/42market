import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@/src/lib/backend/authenticated-fetch", () => ({ callBackend: vi.fn() }));

import type { MyShop } from "./my-shops.types";
import { pickActiveShop } from "./server";

const shop = (id: string): MyShop => ({ id, slug: id, name: id, status: "ACTIVE", role: "OWNER", imageUrl: null });

describe("pickActiveShop", () => {
  it("keeps the remembered shop only while the user still belongs to it", () => {
    expect(pickActiveShop([shop("a"), shop("b")], "b")?.id).toBe("b");
    expect(pickActiveShop([shop("a"), shop("b")], "forged-or-left")?.id).toBe("a");
    expect(pickActiveShop([], "a")).toBeNull();
  });
});
