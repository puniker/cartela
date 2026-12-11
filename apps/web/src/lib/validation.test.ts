import { BUSINESS_NAME_MAX_LENGTH, LOCATION_MAX_LENGTH } from "@cartela/shared/business";
import { isUuid } from "@cartela/shared/common";
import { describe, expect, it } from "vitest";

import { validateBusinessBasics } from "./validation";

describe("isUuid", () => {
  it.each([
    "123e4567-e89b-12d3-a456-426614174000",
    "123E4567-E89B-12D3-A456-426614174000",
  ])("acepta %s", (value) => {
    expect(isUuid(value)).toBe(true);
  });

  it.each([
    ["sin guiones", "123e4567e89b12d3a456426614174000"],
    ["un carácter de más", "123e4567-e89b-12d3-a456-4266141740001"],
    ["no hexadecimal", "g23e4567-e89b-12d3-a456-426614174000"],
    ["cadena vacía", ""],
  ])("rechaza %s", (_label, value) => {
    expect(isUuid(value)).toBe(false);
  });

  it.each([null, undefined, 123, {}, ["123e4567-e89b-12d3-a456-426614174000"]])(
    "rechaza valores que no son cadena: %j",
    (value) => {
      expect(isUuid(value)).toBe(false);
    },
  );
});

describe("validateBusinessBasics", () => {
  it("datos válidos → sin errores", () => {
    expect(validateBusinessBasics({ name: "Bar Pepe", location: "Calle Mayor 1" })).toEqual({});
  });

  it("nombre vacío o solo espacios → error de nombre", () => {
    expect(validateBusinessBasics({ name: "" })).toEqual({ name: "Escribe el nombre del local." });
    expect(validateBusinessBasics({ name: "   " })).toEqual({ name: "Escribe el nombre del local." });
  });

  it(`nombre de ${BUSINESS_NAME_MAX_LENGTH} caracteres es válido y ${BUSINESS_NAME_MAX_LENGTH + 1} no`, () => {
    expect(BUSINESS_NAME_MAX_LENGTH).toBe(80);
    expect(validateBusinessBasics({ name: "a".repeat(80) })).toEqual({});
    expect(validateBusinessBasics({ name: "a".repeat(81) })).toEqual({
      name: "Máximo 80 caracteres.",
    });
  });

  it("los espacios de los extremos no cuentan para el límite del nombre", () => {
    expect(validateBusinessBasics({ name: `  ${"a".repeat(80)}  ` })).toEqual({});
  });

  it("ubicación null o ausente → válida", () => {
    expect(validateBusinessBasics({ name: "Bar", location: null })).toEqual({});
    expect(validateBusinessBasics({ name: "Bar" })).toEqual({});
  });

  it(`ubicación de ${LOCATION_MAX_LENGTH} caracteres es válida y ${LOCATION_MAX_LENGTH + 1} no`, () => {
    expect(LOCATION_MAX_LENGTH).toBe(200);
    expect(validateBusinessBasics({ name: "Bar", location: "a".repeat(200) })).toEqual({});
    expect(validateBusinessBasics({ name: "Bar", location: "a".repeat(201) })).toEqual({
      location: "Máximo 200 caracteres.",
    });
  });

  it("ubicación de 200 letras con espacios alrededor sigue siendo válida", () => {
    expect(validateBusinessBasics({ name: "Bar", location: ` ${"a".repeat(200)} ` })).toEqual({});
  });

  it("devuelve todos los errores a la vez", () => {
    expect(validateBusinessBasics({ name: "", location: "a".repeat(201) })).toEqual({
      name: "Escribe el nombre del local.",
      location: "Máximo 200 caracteres.",
    });
  });
});
