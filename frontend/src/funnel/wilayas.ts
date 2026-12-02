// The 58 wilayas (2021 division). The form uses them as suggestions only, so
// any newer wilaya name can still be typed.
export const WILAYAS: { ar: string; fr: string }[] = [
  ["أدرار", "Adrar"], ["الشلف", "Chlef"], ["الأغواط", "Laghouat"], ["أم البواقي", "Oum El Bouaghi"], ["باتنة", "Batna"],
  ["بجاية", "Béjaïa"], ["بسكرة", "Biskra"], ["بشار", "Béchar"], ["البليدة", "Blida"], ["البويرة", "Bouira"],
  ["تمنراست", "Tamanrasset"], ["تبسة", "Tébessa"], ["تلمسان", "Tlemcen"], ["تيارت", "Tiaret"], ["تيزي وزو", "Tizi Ouzou"],
  ["الجزائر", "Alger"], ["الجلفة", "Djelfa"], ["جيجل", "Jijel"], ["سطيف", "Sétif"], ["سعيدة", "Saïda"],
  ["سكيكدة", "Skikda"], ["سيدي بلعباس", "Sidi Bel Abbès"], ["عنابة", "Annaba"], ["قالمة", "Guelma"], ["قسنطينة", "Constantine"],
  ["المدية", "Médéa"], ["مستغانم", "Mostaganem"], ["المسيلة", "M'Sila"], ["معسكر", "Mascara"], ["ورقلة", "Ouargla"],
  ["وهران", "Oran"], ["البيض", "El Bayadh"], ["إليزي", "Illizi"], ["برج بوعريريج", "Bordj Bou Arréridj"], ["بومرداس", "Boumerdès"],
  ["الطارف", "El Tarf"], ["تندوف", "Tindouf"], ["تيسمسيلت", "Tissemsilt"], ["الوادي", "El Oued"], ["خنشلة", "Khenchela"],
  ["سوق أهراس", "Souk Ahras"], ["تيبازة", "Tipaza"], ["ميلة", "Mila"], ["عين الدفلى", "Aïn Defla"], ["النعامة", "Naâma"],
  ["عين تموشنت", "Aïn Témouchent"], ["غرداية", "Ghardaïa"], ["غليزان", "Relizane"], ["تيميمون", "Timimoun"], ["برج باجي مختار", "Bordj Badji Mokhtar"],
  ["أولاد جلال", "Ouled Djellal"], ["بني عباس", "Béni Abbès"], ["عين صالح", "In Salah"], ["عين قزام", "In Guezzam"], ["تقرت", "Touggourt"],
  ["جانت", "Djanet"], ["المغير", "El M'Ghair"], ["المنيعة", "El Meniaa"],
].map(([ar, fr]) => ({ ar, fr }));

/** Same rule as the server: Algerian mobile 05/06/07 + 8 digits. */
export function isAlgerianMobile(raw: string) {
  let d = raw.replace(/\D+/g, "");
  if (d.startsWith("00213")) d = "0" + d.slice(5);
  else if (d.startsWith("213")) d = "0" + d.slice(3);
  else if (d.length === 9 && "567".includes(d[0])) d = "0" + d;
  return /^0[567]\d{8}$/.test(d);
}
