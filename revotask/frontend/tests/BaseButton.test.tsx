import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BaseButton } from "@/components/shared/BaseButton";

describe("BaseButton", () => {
  it("renders children and defaults to type=button", () => {
    render(<BaseButton>Save</BaseButton>);
    expect(screen.getByRole("button", { name: "Save" })).toHaveAttribute("type", "button");
  });

  it.each([
    ["primary", "bg-slate-900"],
    ["secondary", "border-slate-200"],
    ["ghost", "bg-transparent"],
    ["destructive", "bg-rose-600"],
  ] as const)("applies the %s variant", (variant, cls) => {
    render(<BaseButton variant={variant}>Go</BaseButton>);
    expect(screen.getByRole("button")).toHaveClass(cls);
  });

  it("calls onClick", async () => {
    const onClick = vi.fn();
    render(<BaseButton onClick={onClick}>Go</BaseButton>);
    await userEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("is disabled and busy while loading, and ignores clicks", async () => {
    const onClick = vi.fn();
    render(<BaseButton loading onClick={onClick}>Go</BaseButton>);
    const btn = screen.getByRole("button");
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
    await userEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("respects the disabled prop", () => {
    render(<BaseButton disabled>Go</BaseButton>);
    expect(screen.getByRole("button")).toBeDisabled();
  });
});
