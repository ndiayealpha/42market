import { BadRequestException, type PipeTransform } from "@nestjs/common";
import type { ZodType } from "zod";

/** Generic Nest pipe validating a request body/query against any Zod schema — used instead of class-validator DTOs, matching the rest of the monorepo's Zod-first contracts (packages/contracts). */
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodType) {}

  transform(value: unknown) {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        code: "VALIDATION_ERROR",
        message: "Validation failed.",
        fieldErrors: result.error.issues.map((issue) => ({
          field: issue.path.join(".") || "root",
          message: issue.message,
        })),
      });
    }
    return result.data;
  }
}
