// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { EvaluatedProperty } from "@/types/housing";

import {
  computeNeighborhoodPriceMetrics,
  NeighborhoodMetricsTab,
} from "./neighborhood-metrics-tab";
import type { PortalController } from "./use-portal-controller";

const prop = (
  id: string,
  neighborhood: string,
  totalMonthly: number,
  areaM2: number,
): EvaluatedProperty =>
  ({
    provider: "quintoandar",
    id,
    cityCode: "BH",
    neighborhood,
    totalMonthly,
    areaM2,
  }) as unknown as EvaluatedProperty;

const SAMPLE = [
  prop("1", "Lourdes", 5000, 50),
  prop("2", "Lourdes", 6000, 60),
  prop("3", "Buritis", 3000, 50),
];

function buildCtl(overrides: Partial<PortalController> = {}): PortalController {
  return {
    activeTab: "metrics",
    filteredItems: SAMPLE,
    filteredTotal: SAMPLE.length,
    setActiveTab: vi.fn(),
    setSelectedNeighborhoods: vi.fn(),
    ...overrides,
  } as unknown as PortalController;
}

describe("NeighborhoodMetricsTab", () => {
  it("computes average, median, range, and R$/m² per neighborhood", () => {
    const rows = computeNeighborhoodPriceMetrics(SAMPLE);
    const lourdes = rows.find((r) => r.neighborhood === "Lourdes")!;
    expect(lourdes.count).toBe(2);
    expect(lourdes.avgMonthly).toBe(5500);
    expect(lourdes.medianMonthly).toBe(5500);
    expect(lourdes.minMonthly).toBe(5000);
    expect(lourdes.maxMonthly).toBe(6000);
    expect(lourdes.avgPerM2).toBe(100);
  });

  it("renders nothing when another tab is active", () => {
    const { container } = render(
      <NeighborhoodMetricsTab ctl={buildCtl({ activeTab: "properties" })} />,
    );
    expect(container.textContent).toBe("");
  });

  it("prefers unpaginated server neighborhoodPriceMetrics over the paged slice", () => {
    const serverMetrics = [
      {
        key: "BH:Savassi",
        cityCode: "BH",
        neighborhood: "Savassi",
        count: 142,
        avgMonthly: 4800,
        medianMonthly: 4700,
        minMonthly: 3500,
        maxMonthly: 6400,
        avgPerM2: 88,
        avgAreaM2: 55,
      },
    ];
    render(
      <NeighborhoodMetricsTab
        ctl={buildCtl({ neighborhoodPriceMetrics: serverMetrics })}
      />,
    );
    expect(screen.getAllByText("142").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Savassi")).toBeTruthy();
  });

  it("shows each neighborhood ranking score next to its name", () => {
    render(
      <NeighborhoodMetricsTab
        ctl={buildCtl({
          neighborhoodRanking: [
            {
              cityCode: "BH",
              neighborhood: "Lourdes",
              dynamicScore: 8.74,
              dynamicCityRank: 1,
            },
            {
              cityCode: "BH",
              neighborhood: "Buritis",
              dynamicScore: 6.2,
              dynamicCityRank: 9,
            },
          ] as unknown as PortalController["neighborhoodRanking"],
        })}
      />,
    );
    expect(screen.getByText("8.7")).toBeTruthy();
    expect(screen.getByText("6.2")).toBeTruthy();
  });

  it("lets users click neighborhoods to compare side by side and jump to listings", () => {
    const ctl = buildCtl();
    render(<NeighborhoodMetricsTab ctl={ctl} />);

    fireEvent.click(screen.getByRole("button", { name: /Lourdes/ }));
    fireEvent.click(screen.getByRole("button", { name: /Buritis/ }));

    expect(screen.getByText("Comparação (2)")).toBeTruthy();

    fireEvent.click(screen.getAllByRole("button", { name: "Ver anúncios" })[0]!);
    expect(ctl.setSelectedNeighborhoods).toHaveBeenCalledWith(["BH:Buritis"]);
    expect(ctl.setActiveTab).toHaveBeenCalledWith("properties");
  });
});
