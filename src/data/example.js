export const coverages = [
  { key: 'agricultural', label: 'Agricultural', color: '#a590d4' },
  { key: 'forest', label: 'Forest Stands', color: '#74bb42' },
  { key: 'shrubland', label: 'Shrubland', color: '#f5aa3c' },
];

const datasetYears = Array.from({ length: 12 }, (_, index) => 2014 + index);
const baseDistrictData = [
    ['Leiria', 720, 1900, 3600], ['Viseu', 500, 1750, 2800], ['Aveiro', 280, 1100, 2300],
    ['Évora', 1500, 520, 1150], ['Porto', 580, 1200, 1050], ['Lisboa', 280, 560, 320],
    ['Braga', 340, 940, 1780], ['Bragança', 420, 880, 1220], ['Castelo Branco', 850, 1100, 2100],
    ['Coimbra', 330, 1420, 1900], ['Faro', 610, 520, 980], ['Guarda', 390, 760, 1300],
    ['Portalegre', 720, 440, 1060], ['Santarém', 780, 970, 1620], ['Setúbal', 430, 640, 1180],
    ['Viana do Castelo', 250, 1280, 1540], ['Vila Real', 460, 1190, 1830], ['Beja', 920, 310, 740],
].map(([label, agricultural, forest, shrubland]) => ({ label, agricultural, forest, shrubland }));

export const districtData = Object.fromEntries(datasetYears.map((year) => {
  const factor = 0.72 + ((year - 2014) % 6) * 0.08;
  return [
    year,
    baseDistrictData.map((district) => ({
      ...district,
      agricultural: Math.round(district.agricultural * factor),
      forest: Math.round(district.forest * factor),
      shrubland: Math.round(district.shrubland * factor),
    })),
  ];
}));

export const yearlyData = datasetYears.map((year, index) => ({
  label: String(year),
  agricultural: 1200 + index * 90,
  forest: 4600 - index * 260,
  shrubland: 6800 - index * 420,
}));

export const years = yearlyData.map((item) => Number(item.label)).reverse();

export function getRankingRows(groupBy, year) {
  return groupBy === 'district' ? districtData[year] || districtData[years[0]] : yearlyData;
}
