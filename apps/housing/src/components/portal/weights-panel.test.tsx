// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_WEIGHTS } from "@/lib/scoring-engine";

import { WeightsPanel } from "./weights-panel";
import type { PortalController } from "./use-portal-controller";

function buildCtl(
  overrides: Partial<PortalController> = {},
): PortalController {
  return {
    activePresetId: "balanced-original",
    applyPreset: vi.fn(),
    showSlidersDrawer: true,
    updateWeight: vi.fn(),
    weights: { ...DEFAULT_WEIGHTS },
    ...overrides,
  } as unknown as PortalController;
}

describe("WeightsPanel", () => {
  it("renders nothing when the drawer is closed", () => {
    const { container } = render(
      <WeightsPanel ctl={buildCtl({ showSlidersDrawer: false })} />,
    );
    expect(container.textContent).toBe("");
  });

  it("renders current weight values, short presets, and Reset button", () => {
    const ctl = buildCtl();
    render(<WeightsPanel ctl={ctl} />);
    expect(screen.getByText("Calibrar ranking")).toBeTruthy();
    expect(screen.getByText("6.5x")).toBeTruthy();
    expect(screen.getAllByText(/R\$ 4\.500/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("+15 pts")).toBeTruthy();
    expect(screen.getByText("-22 pts")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Perfeito" }));
    expect(ctl.applyPreset).toHaveBeenCalledWith("perfeito");

    fireEvent.click(screen.getByRole("button", { name: /Reset/ }));
    expect(ctl.applyPreset).toHaveBeenCalledWith("balanced-original");
  });

  it("marks active preset and shows Personalizado when no preset matches", () => {
    const { rerender } = render(
      <WeightsPanel ctl={buildCtl({ activePresetId: "perfeito" })} />,
    );
    expect(screen.queryByText("Personalizado")).toBeNull();
    rerender(
      <WeightsPanel ctl={buildCtl({ activePresetId: "custom" })} />,
    );
    expect(screen.getByText("Personalizado")).toBeTruthy();
  });

  it("fires updateWeight from the property sliders", () => {
    const ctl = buildCtl();
    render(<WeightsPanel ctl={ctl} />);

    fireEvent.change(screen.getByLabelText("Nota do bairro"), {
      target: { value: "7" },
    });
    expect(ctl.updateWeight).toHaveBeenCalledWith("neighborhoodMultiplier", 7);

    fireEvent.change(screen.getByLabelText("Modernidade"), {
      target: { value: "1" },
    });
    expect(ctl.updateWeight).toHaveBeenCalledWith("modernityMultiplier", 1);

    fireEvent.change(screen.getByLabelText(/Nuances/), {
      target: { value: "1.5" },
    });
    expect(ctl.updateWeight).toHaveBeenCalledWith("nuancesMultiplier", 1.5);

    fireEvent.change(screen.getByLabelText("Bônus 1 vaga"), {
      target: { value: "8" },
    });
    expect(ctl.updateWeight).toHaveBeenCalledWith("parkingBonus1", 8);

    fireEvent.change(screen.getByLabelText("Bônus não mobiliado"), {
      target: { value: "20" },
    });
    expect(ctl.updateWeight).toHaveBeenCalledWith("unfurnishedBonus", 20);

    fireEvent.change(screen.getByLabelText("Penalidade mobiliado"), {
      target: { value: "-10" },
    });
    expect(ctl.updateWeight).toHaveBeenCalledWith("furnishedPenalty", -10);

    fireEvent.change(screen.getByLabelText("Área mín."), {
      target: { value: "50" },
    });
    expect(ctl.updateWeight).toHaveBeenCalledWith("minAreaM2", 50);

    fireEvent.change(screen.getByLabelText("Área máx."), {
      target: { value: "110" },
    });
    expect(ctl.updateWeight).toHaveBeenCalledWith("maxAreaM2", 110);
  });

  it("does not offer a modernity cut-off slider", () => {
    render(<WeightsPanel ctl={buildCtl()} />);
    expect(screen.queryByLabelText(/Corte Mínimo Modernidade/)).toBeNull();
    expect(screen.queryByText(/Corte Mínimo Modernidade/)).toBeNull();
  });

  it("cascades budgetIdeal up to budgetMax and budgetHardCap when needed", () => {
    const ctl = buildCtl({
      weights: { ...DEFAULT_WEIGHTS, budgetIdeal: 4500, budgetMax: 5000, budgetHardCap: 6000 },
    });
    render(<WeightsPanel ctl={ctl} />);
    fireEvent.change(screen.getByLabelText(/Teto ideal/), {
      target: { value: "6000" },
    });
    expect(ctl.updateWeight).toHaveBeenCalledWith("budgetIdeal", 6000);
    expect(ctl.updateWeight).toHaveBeenCalledWith("budgetMax", 6000);
    expect(ctl.updateWeight).toHaveBeenCalledWith("budgetHardCap", 6350);
  });

  it("does not cascade budgetIdeal when it stays below the current max", () => {
    const ctl = buildCtl();
    render(<WeightsPanel ctl={ctl} />);
    fireEvent.change(screen.getByLabelText(/Teto ideal/), {
      target: { value: "4000" },
    });
    expect(ctl.updateWeight).toHaveBeenCalledWith("budgetIdeal", 4000);
    expect(ctl.updateWeight).not.toHaveBeenCalledWith(
      "budgetMax",
      expect.anything(),
    );
  });

  it("clamps budgetMax to at least budgetIdeal and bumps the hard cap", () => {
    const ctl = buildCtl({
      weights: { ...DEFAULT_WEIGHTS, budgetIdeal: 4500, budgetMax: 5000, budgetHardCap: 6500 },
    });
    render(<WeightsPanel ctl={ctl} />);
    fireEvent.change(screen.getByLabelText(/Teto máximo/), {
      target: { value: "4000" },
    });
    expect(ctl.updateWeight).toHaveBeenCalledWith("budgetMax", 4500);
    expect(ctl.updateWeight).not.toHaveBeenCalledWith(
      "budgetHardCap",
      expect.anything(),
    );
  });

  it("toggles the parking and mega-condo switches", () => {
    const ctl = buildCtl();
    render(<WeightsPanel ctl={ctl} />);
    fireEvent.click(screen.getByLabelText("Exigir ≥ 1 vaga"));
    expect(ctl.updateWeight).toHaveBeenCalledWith("requireParking", false);
    fireEvent.click(screen.getByLabelText("Penalizar megacondomínio"));
    expect(ctl.updateWeight).toHaveBeenCalledWith("penalizeMegaCondo", false);
  });

  it("fires updateWeight from the neighborhood sub-weight sliders", () => {
    const ctl = buildCtl();
    render(<WeightsPanel ctl={ctl} />);
    fireEvent.change(screen.getByLabelText("Vida urbana"), {
      target: { value: "2" },
    });
    expect(ctl.updateWeight).toHaveBeenCalledWith("urbanBreathingWeight", 2);
    fireEvent.change(screen.getByLabelText("Logística até o Nu"), {
      target: { value: "3" },
    });
    expect(ctl.updateWeight).toHaveBeenCalledWith("commuteLogisticsWeight", 3);
    expect(screen.queryByLabelText(/Oferta de Prédios Bons/)).toBeNull();
    expect(screen.queryByLabelText(/Poder de Compra/)).toBeNull();
    fireEvent.change(screen.getByLabelText("Segurança pública"), {
      target: { value: "2.5" },
    });
    expect(ctl.updateWeight).toHaveBeenCalledWith("safetyCarWeight", 2.5);
  });

  it("falls back to 1x for a missing nuancesMultiplier", () => {
    const weights = { ...DEFAULT_WEIGHTS } as unknown as Record<string, unknown>;
    delete weights.nuancesMultiplier;
    render(<WeightsPanel ctl={buildCtl({ weights: weights as never })} />);
    expect(screen.getAllByText("1.0x").length).toBeGreaterThanOrEqual(1);
    expect(
      (screen.getByLabelText(/Nuances/) as HTMLInputElement).value,
    ).toBe("1");
  });
});
