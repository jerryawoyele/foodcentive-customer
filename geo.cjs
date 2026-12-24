const areas = require("./src/areas.json");
const cities = [
  ...areas,
  "Lagos",
  "Lekki",
  "Yaba",
  "Ajah",
  "Victoria Island",
  "Ikoyi",
  "Maryland",
  "Isolo",
  "Oshodi",
  "Festac Town",
  "Ogba",
  "Gbagada",
  "Magodo",
  "Ketu",
  "Ojodu",
  "Oregun",
  "Ilupeju",
  "Bariga",
  "Iyana Ipaja",
  "Isheri",
  "Opebi",
  "Sangotedo",
  "Ikotun",
  "Ogudu",
  "Ijesha",
  "Iganmu",
  "Ajegunle",
  "Agbara",
  "Ikate",
  "Ajiran",
  "Alaba",
  "Ojota",
  "Abule Egba",
  "Ijanikin",
];
function normal(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
}
function suggest(city, region, country) {
  try {
    city = decodeURIComponent(city || "");
  } catch {
    return "";
  }
  const key = normal(city).replace(/lagosstate$/, "");
  if (!key || (country && normal(country) !== "ng")) return "";
  if (region && !["la", "ngla", "lagos", "lagosstate"].includes(normal(region)))
    return "";
  return (
    cities.find((a) => normal(a) === key || normal(a) + "lagos" === key) || ""
  );
}
module.exports = { cities, suggest };
