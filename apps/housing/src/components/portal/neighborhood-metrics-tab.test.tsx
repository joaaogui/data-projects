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
  it("computes average, median, P25–P75, R$/m², condo/rent/IPTU, score, commute, furniture, and parking per neighborhood", () => {
    const rich = [
      {
        provider: "quintoandar",
        id: "1",
        cityCode: "BH",
        neighborhood: "Lourdes",
        totalMonthly: 5000,
        rent: 4000,
        condoFee: 800,
        iptu: 200,
        areaM2: 50,
        finalScore: 180,
        commuteMinutes: 12,
        furnitureTier: "UNFURNISHED",
        parkingSpaces: 1,
        bedrooms: 2,
      },
      {
        provider: "quintoandar",
        id: "2",
        cityCode: "BH",
        neighborhood: "Lourdes",
        totalMonthly: 6000,
        rent: 4800,
        condoFee: 1000,
        iptu: 200,
        areaM2: 60,
        finalScore: 200,
        commuteMinutes: 18,
        furnitureTier: "FULLY_FURNISHED",
        parkingSpaces: 0,
        bedrooms: 3,
      },
      prop("3", "Buritis", 3000, 50),
    ] as unknown as EvaluatedProperty[];

    const rows = computeNeighborhoodPriceMetrics(rich);
    const lourdes = rows.find((r) => r.neighborhood === "Lourdes")!;
    expect(lourdes.count).toBe(2);
    expect(lourdes.avgMonthly).toBe(5500);
    expect(lourdes.medianMonthly).toBe(5500);
    expect(lourdes.p25Monthly).toBe(5250);
    expect(lourdes.p75Monthly).toBe(5750);
    expect(lourdes.minMonthly).toBe(5000);
    expect(lourdes.maxMonthly).toBe(6000);
    expect(lourdes.avgPerM2).toBe(100);
    expect(lourdes.medianPerM2).toBe(100);
    expect(lourdes.avgRent).toBe(4400);
    expect(lourdes.avgCondoFee).toBe(900);
    expect(lourdes.avgIptu).toBe(200);
    expect(lourdes.condoPct).toBe(16);
    expect(lourdes.avgScore).toBe(190);
    expect(lourdes.avgCommuteMinutes).toBe(15);
    expect(lourdes.unfurnishedPct).toBe(50);
    expect(lourdes.withParkingPct).toBe(50);
    expect(lourdes.avgBedrooms).toBe(2.5);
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

  it("supports sorting by new metrics and shows them in the comparison tray", () => {
    const rich = [
      { ...prop("1", "Lourdes", 5000, 50), condoFee: 900, rent: 3900, iptu: 200, finalScore: 210, commuteMinutes: 10, furnitureTier: "UNFURNISHED", parkingSpaces: 1, bedrooms: 2 },
      { ...prop("2", "Buritis", 3500, 50), condoFee: 500, rent: 2900, iptu: 100, finalScore: 140, commuteMinutes: 28, furnitureTier: "FULLY_FURNISHED", parkingSpaces: 1, bedrooms: 2 },
    ] as unknown as EvaluatedProperty[];
    render(<NeighborhoodMetricsTab ctl={buildCtl({ filteredItems: rich })} />);

    fireEvent.click(screen.getByRole("button", { name: "Menor cond." }));
    fireEvent.click(screen.getByRole("button", { name: /Buritis/ }));
    expect(screen.getByText(/Cond\.: R\$ 500/)).toBeTruthy();
    expect(screen.getByText(/Nota média: 140\.0/)).toBeTruthy();
    expect(screen.getByText(/Nu BH: ~28 min/)).toBeTruthy();
    expect(screen.getByText(/Com vaga: 100%/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Melhor nota" }));
    expect(screen.getByText("210.0 pts")).toBeTruthy();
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
