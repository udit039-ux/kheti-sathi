// Approximate town-centre coordinates.
export const LOCATIONS = [
  { id: 'kathmandu', en: 'Kathmandu', ne: 'काठमाडौँ', latitude: 27.7172, longitude: 85.324 },
  { id: 'pokhara', en: 'Pokhara', ne: 'पोखरा', latitude: 28.2096, longitude: 83.9856 },
  { id: 'biratnagar', en: 'Biratnagar', ne: 'विराटनगर', latitude: 26.4525, longitude: 87.2718 },
  { id: 'birgunj', en: 'Birgunj', ne: 'वीरगन्ज', latitude: 27.0104, longitude: 84.877 },
  { id: 'bharatpur', en: 'Bharatpur (Chitwan)', ne: 'भरतपुर (चितवन)', latitude: 27.6833, longitude: 84.4333 },
  { id: 'butwal', en: 'Butwal', ne: 'बुटवल', latitude: 27.7006, longitude: 83.4484 },
  { id: 'nepalgunj', en: 'Nepalgunj', ne: 'नेपालगन्ज', latitude: 28.05, longitude: 81.6167 },
  { id: 'surkhet', en: 'Birendranagar (Surkhet)', ne: 'वीरेन्द्रनगर (सुर्खेत)', latitude: 28.6019, longitude: 81.6339 },
  { id: 'dhangadhi', en: 'Dhangadhi', ne: 'धनगढी', latitude: 28.6852, longitude: 80.6216 },
  { id: 'janakpur', en: 'Janakpur', ne: 'जनकपुर', latitude: 26.7288, longitude: 85.9263 },
  { id: 'dharan', en: 'Dharan', ne: 'धरान', latitude: 26.812, longitude: 87.2836 },
  { id: 'hetauda', en: 'Hetauda', ne: 'हेटौँडा', latitude: 27.4283, longitude: 85.0322 },
]

export const CROPS = [
  { id: 'tomato', en: 'Tomato', ne: 'गोलभेँडा' },
  { id: 'potato', en: 'Potato', ne: 'आलु' },
  { id: 'rice', en: 'Rice', ne: 'धान' },
  { id: 'maize', en: 'Maize', ne: 'मकै' },
  { id: 'wheat', en: 'Wheat', ne: 'गहुँ' },
  { id: 'cauliflower', en: 'Cauliflower', ne: 'काउली' },
  { id: 'cabbage', en: 'Cabbage', ne: 'बन्दा' },
  { id: 'chili', en: 'Chili', ne: 'खुर्सानी' },
  { id: 'onion', en: 'Onion', ne: 'प्याज' },
  { id: 'cucumber', en: 'Cucumber', ne: 'काँक्रो' },
  { id: 'mustard', en: 'Mustard', ne: 'तोरी' },
]

export const cropLabel = (id, language) =>
  CROPS.find((crop) => crop.id === id.toLowerCase())?.[language] ?? id
