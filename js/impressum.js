// Impressum – HIER deine Angaben eintragen (z. B. direkt auf GitHub: Datei öffnen › Stift-Symbol › Commit).
// Solange name, street, city und email leer sind, ist die Impressum-Seite in der App ausgeblendet.
// Statt der Wohnadresse kann eine ladungsfähige Service-Adresse (Impressum-Service) eingetragen werden.
export const IMPRESSUM = {
  name: '', // Vor- und Nachname
  street: '', // Straße und Hausnummer
  city: '', // PLZ und Ort
  country: 'Deutschland',
  email: '', // E-Mail-Adresse
  phone: '', // optional: Telefon oder ein anderer schneller Kontaktweg
};

export const impressumFilled = (i = IMPRESSUM) => [i.name, i.street, i.city, i.email].every((v) => typeof v === 'string' && v.trim());
