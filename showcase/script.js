const journeyTabs = [...document.querySelectorAll('.steps [role="tab"]')];
function activateJourneyTab(tab, moveFocus = false) {
  for (const item of journeyTabs) {
    const selected = item === tab;
    item.setAttribute('aria-selected', String(selected));
    item.tabIndex = selected ? 0 : -1;
    document.getElementById(item.getAttribute('aria-controls')).hidden = !selected;
  }
  if (moveFocus) tab.focus();
}
journeyTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => activateJourneyTab(tab));
  tab.addEventListener('keydown', (event) => {
    let next;
    if (event.key === 'ArrowRight') next = (index + 1) % journeyTabs.length;
    if (event.key === 'ArrowLeft') next = (index + journeyTabs.length - 1) % journeyTabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = journeyTabs.length - 1;
    if (next !== undefined) {
      event.preventDefault();
      activateJourneyTab(journeyTabs[next], true);
    }
  });
});

const patientLanguages = {
  en: { kicker: 'Good morning', title: 'Your vaccine journey', subtitle: 'Find a centre, book a slot, and keep your record close.', label: 'Latest status', card: 'Vaccine record ready', meta: 'Verified event history · 3 updates', primary: 'Find a centre', secondary: 'Scan QR', note: 'English selected.' },
  hi: { kicker: 'सुप्रभात', title: 'आपकी टीका यात्रा', subtitle: 'केंद्र खोजें, स्लॉट बुक करें और अपना रिकॉर्ड संभालें।', label: 'नवीनतम स्थिति', card: 'टीका रिकॉर्ड तैयार', meta: 'सत्यापित इवेंट इतिहास · 3 अपडेट', primary: 'केंद्र खोजें', secondary: 'QR स्कैन', note: 'हिंदी चुनी गई।' },
  mr: { kicker: 'शुभ प्रभात', title: 'तुमचा लसीकरण प्रवास', subtitle: 'केंद्र शोधा, स्लॉट बुक करा आणि तुमचा रेकॉर्ड जवळ ठेवा.', label: 'ताजी स्थिती', card: 'लसीकरण रेकॉर्ड तयार', meta: 'सत्यापित इव्हेंट इतिहास · ३ अपडेट', primary: 'केंद्र शोधा', secondary: 'QR स्कॅन', note: 'मराठी निवडली आहे.' },
  ta: { kicker: 'காலை வணக்கம்', title: 'உங்கள் தடுப்பூசி பயணம்', subtitle: 'மையத்தைக் கண்டுபிடித்து, நேரத்தை பதிவு செய்து, பதிவை வைத்திருங்கள்.', label: 'சமீபத்திய நிலை', card: 'தடுப்பூசி பதிவு தயார்', meta: 'சரிபார்க்கப்பட்ட நிகழ்வு வரலாறு · 3 புதுப்பிப்புகள்', primary: 'மையத்தை தேடு', secondary: 'QR ஸ்கேன்', note: 'தமிழ் தேர்ந்தெடுக்கப்பட்டது.' }
};
const languageTabs = [...document.querySelectorAll('.language-tab')];
function activateLanguage(tab, moveFocus = false) {
  const copy = patientLanguages[tab.dataset.lang];
  languageTabs.forEach((item) => {
    const active = item === tab;
    item.classList.toggle('is-active', active);
    item.setAttribute('aria-selected', String(active));
    item.tabIndex = active ? 0 : -1;
  });
  document.querySelector('#patient-phone').setAttribute('aria-labelledby', tab.id);
  document.querySelector('#phone-kicker').textContent = copy.kicker;
  document.querySelector('#phone-title').textContent = copy.title;
  document.querySelector('#phone-subtitle').textContent = copy.subtitle;
  document.querySelector('#phone-card-label').textContent = copy.label;
  document.querySelector('#phone-card-title').textContent = copy.card;
  document.querySelector('#phone-card-meta').textContent = copy.meta;
  document.querySelector('#phone-action-primary').textContent = copy.primary;
  document.querySelector('#phone-action-secondary').textContent = copy.secondary;
  document.querySelector('#language-note').textContent = copy.note;
  clearPhone();
  if (moveFocus) tab.focus();
}
languageTabs.forEach((tab, index) => {
  tab.tabIndex = index === 0 ? 0 : -1;
  tab.addEventListener('click', () => activateLanguage(tab));
  tab.addEventListener('keydown', (event) => {
    let next;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % languageTabs.length;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index + languageTabs.length - 1) % languageTabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = languageTabs.length - 1;
    if (next !== undefined) {
      event.preventDefault();
      activateLanguage(languageTabs[next], true);
    }
  });
});

const bookingOptions = document.querySelectorAll('[data-first]');
function playBooking(first) {
  bookingOptions.forEach(option => option.setAttribute('aria-pressed', String(option.dataset.first === first)));
  for (const id of ['a', 'b']) {
    const cell = document.getElementById('result-' + id);
    cell.textContent = !first ? 'Waiting' : first === id ? '201 · Booked' : '409 · Slot full';
    cell.classList.toggle('booked', first === id);
  }
  document.getElementById('capacity').textContent = first ? '0 slots left' : '1 slot left';
  document.getElementById('booking-explanation').textContent = first
    ? 'Request ' + first.toUpperCase() + ' takes the last slot. The server confirms one booking and asks the other person to choose a different time.'
    : 'Both requests are ready for the same slot.';
}
bookingOptions.forEach(button => button.addEventListener('click', () => playBooking(button.dataset.first)));
document.getElementById('reset-booking').addEventListener('click', () => playBooking(null));

const samples = {
  en: [['Sample centre','Lake Road Clinic','Tuesday · 09:00'],['Sample QR result','Record found','Demo ID · SS-204']],
  hi: [['नमूना केंद्र','लेक रोड क्लिनिक','मंगलवार · 09:00'],['नमूना QR परिणाम','रिकॉर्ड मिला','डेमो आईडी · SS-204']],
  mr: [['नमुना केंद्र','लेक रोड क्लिनिक','मंगळवार · 09:00'],['नमुना QR निकाल','नोंद सापडली','डेमो आयडी · SS-204']],
  ta: [['மாதிரி மையம்','லேக் ரோடு கிளினிக்','செவ்வாய் · 09:00'],['மாதிரி QR முடிவு','பதிவு கிடைத்தது','மாதிரி எண் · SS-204']]
};
const phoneControls = [...document.querySelectorAll('.phone-actions button')];
function clearPhone() {
  phoneControls.forEach(button => button.setAttribute('aria-pressed','false'));
  document.getElementById('patient-phone').lang = document.querySelector('.language-tab.is-active').dataset.lang;
}
clearPhone();
phoneControls.forEach((button,i) => button.addEventListener('click', () => {
  const reset = button.getAttribute('aria-pressed') === 'true';
  clearPhone();
  if (reset) return activateLanguage(document.querySelector('.language-tab.is-active'));
  button.setAttribute('aria-pressed','true');
  const lang = document.getElementById('patient-phone').lang;
  ['label','title','meta'].forEach((key,k) => {
    document.getElementById('phone-card-' + key).textContent = samples[lang][i][k];
  });
}));
