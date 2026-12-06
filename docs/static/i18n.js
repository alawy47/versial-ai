// Interface text in Arabic (default) and English.
const I18N = (() => {
  const T = {
    ar: {
      title: "VERITAS · فحص الأخبار",
      navTool: "الأداة", navMethod: "كيف تعمل", toggle: "English",
      h1: "قبل أن تشارك الخبر، افحصه.",
      lede: "الصق مقالاً لتقرأ الأداة أسلوبه، أو اكتب ادعاءً لتبحث عنه في تقارير جهات التدقيق العربية. كل شيء يجري داخل متصفحك.",
      tabArticle: "تحليل مقال", tabClaim: "البحث عن ادعاء",
      articleLabel: "نص المقال", articlePh: "الصق نص الخبر كاملاً هنا، بالعربية أو الإنجليزية…",
      tryLabel: "جرّب مثالاً:", sampleFormal: "خبر بصياغة رسمية", sampleViral: "منشور بصياغة مثيرة",
      clear: "مسح", analyze: "حلّل المقال", analyzing: "جارٍ التحليل…",
      chars: (n) => `${n.toLocaleString("en-US")} حرف`,
      loading: "جارٍ تحميل النموذج…", ready: "النموذج جاهز ويعمل على جهازك", loadFail: "تعذّر تحميل النموذج. أعد تحميل الصفحة.",
      emptyHint: "النتيجة تظهر هنا. الأداة تقيس مدى تشابه أسلوب النص مع أخبار موثوقة أو مضلِّلة في بيانات تدريبها، ولا تتحقق من صحة الوقائع.",
      vReal: "يشبه الأخبار الموثوقة", vFake: "يشبه الأخبار المضلِّلة", vLow: "غير حاسم", vShort: "النص قصير جداً",
      subConf: (p) => `ثقة النموذج ${p}٪`,
      subLow: (lean, p) => `يميل قليلاً إلى «${lean}» بثقة ${p}٪ فقط. لا تعتمد على هذه النتيجة.`,
      subShort: "يحتاج النموذج فقرة واحدة على الأقل ليحكم على الأسلوب. أضف نص الخبر كاملاً.",
      leanReal: "موثوق", leanFake: "مضلِّل",
      scaleFake: "مضلِّل", scaleMid: "غير حاسم", scaleReal: "موثوق",
      sigFake: "كلمات قرّبته من المضلِّل", sigReal: "كلمات قرّبته من الموثوق", sigNone: "لا شيء بارز",
      noteAr: "النموذج العربي تعلّم من مقالات صُنّفت حسب موثوقية الموقع الناشر، فالنتيجة إشارة عن الأسلوب والمصدر، وليست تحققاً من الخبر.",
      noteEn: "النموذج الإنجليزي تعلّم من بيانات ISOT. النتيجة إشارة عن الأسلوب، وليست تحققاً من الخبر.",
      errEmpty: "الصق نص مقال أولاً.",
      errLang: "الأداة تدعم العربية والإنجليزية فقط. الصق نصاً بإحدى اللغتين.",
      errWords: "لم يجد النموذج كلمات يعرفها في هذا النص. جرّب نصاً أطول بالعربية أو الإنجليزية.",
      errDownload: "تعذّر تنزيل النموذج. تحقق من اتصالك وحاول مرة أخرى.",
      errGeneric: "تعذّر تحليل هذا النص.",
      claimLabel: "الادعاء", claimPh: "اكتب الادعاء بالعربية، مثل: منظمة الصحة العالمية تقول إن الكحول لا يقتل كورونا",
      claimNote: "نبحث في 4,633 ادعاءً عربياً دقّقتها مسبار وفتبيّن و AFP بين 2016 و2021. عدم وجود نتيجة لا يعني أن الادعاء صحيح.",
      search: "ابحث في التدقيقات", searching: "جارٍ البحث…",
      claimEmpty: "ستظهر هنا أقرب التدقيقات المنشورة، مع رابط التقرير الأصلي لكل منها.",
      claimShort: "اكتب ادعاءً من 15 حرفاً على الأقل.",
      claimArabic: "قاعدة الادعاءات عربية. اكتب الادعاء بالعربية.",
      claimFail: "تعذّر تحميل قاعدة الادعاءات. تحقق من اتصالك وحاول مرة أخرى.",
      claimNone: (p) => `لم نجد تدقيقاً لهذا الادعاء. أقرب نتيجة تشبهه بنسبة ${p}٪ فقط. هذا لا يعني أنه صحيح أو خاطئ: القاعدة تغطي 2016–2021 فقط.`,
      claimSimilar: "أقرب النتائج مشابهة وليست مطابقة. تأكّد أنها تتحدث عن الادعاء نفسه.",
      similarity: "التشابه", readReport: "اقرأ التقرير",
      vF: "مفنَّد", vP: "مضلِّل جزئياً", vT: "صحيح", vS: "ساخر", vU: "غير قابل للتحقق",
      methodTitle: "كيف تعمل، وما الذي لا تستطيعه",
      m1t: "قراءة الأسلوب",
      m1: "نموذجان لتصنيف النصوص، واحد لكل لغة، تعلّما من عشرات الآلاف من المقالات المصنّفة. يلتقط النموذج أنماط الصياغة والمفردات، ثم يعطي درجة ثقة ويعرض الكلمات التي أثّرت في قراره.",
      fEn: "الإنجليزي", fEnV: "دقة 99.1٪ على بيانات ISOT", fAr: "العربي", fArV: "دقة 84.7٪ على 54,878 مقال اختبار",
      m2t: "البحث في التدقيقات",
      m2: "يقارن الادعاء الذي تكتبه بقاعدة AraFacts التي جمعت تقارير جهات تدقيق عربية، ويعرض أقرب النتائج مع حكم المدقّق ورابط التقرير.",
      m3t: "الحدود",
      m3: "النموذج لا يعرف الوقائع ولا يتحقق من المصادر. البيانات العربية صُنّفت حسب موثوقية الموقع الناشر لا حسب صحة كل خبر، لذلك عامِل النتيجة كإشارة أولى، وارجع دائماً إلى مصدر موثوق قبل النشر.",
      privacy: "لا يُرسل أي نص إلى خادم: النماذج تُحمَّل مرة واحدة وتعمل على جهازك.",
      credits: "قاعدة الادعاءات: AraFacts (Sheikh Ali وآخرون، 2021) برخصة CC BY-NC 4.0. بيانات التدريب: ISOT Fake News، و Arabic Fake News من Hugging Face."
    },
    en: {
      title: "VERITAS · News check",
      navTool: "Tool", navMethod: "How it works", toggle: "العربية",
      h1: "Check the story before you share it.",
      lede: "Paste an article to have its writing style read, or type a claim to look it up in Arabic fact-checkers' reports. Everything runs in your browser.",
      tabArticle: "Analyze an article", tabClaim: "Look up a claim",
      articleLabel: "Article text", articlePh: "Paste the full news text here, in English or Arabic…",
      tryLabel: "Try an example:", sampleFormal: "Formal news report", sampleViral: "Sensational post",
      clear: "Clear", analyze: "Analyze article", analyzing: "Analyzing…",
      chars: (n) => `${n.toLocaleString("en-US")} characters`,
      loading: "Loading the model…", ready: "Model ready, running on your device", loadFail: "The model could not load. Reload the page.",
      emptyHint: "The result appears here. The tool measures how closely the writing resembles reliable or misleading news in its training data. It does not check facts.",
      vReal: "Reads like reliable news", vFake: "Reads like misleading news", vLow: "Inconclusive", vShort: "Too short to judge",
      subConf: (p) => `Model confidence ${p}%`,
      subLow: (lean, p) => `Leans slightly “${lean}” at only ${p}% confidence. Don’t rely on this result.`,
      subShort: "The model needs at least a paragraph to judge the style. Add the full article.",
      leanReal: "reliable", leanFake: "misleading",
      scaleFake: "Misleading", scaleMid: "Inconclusive", scaleReal: "Reliable",
      sigFake: "Words pulling towards misleading", sigReal: "Words pulling towards reliable", sigNone: "Nothing stands out",
      noteAr: "The Arabic model learned from articles labelled by the credibility of the publishing site, so this is a signal about style and source, not a fact-check.",
      noteEn: "The English model learned from the ISOT dataset. This is a signal about style, not a fact-check.",
      errEmpty: "Paste an article first.",
      errLang: "Only English and Arabic are supported. Paste text in one of them.",
      errWords: "The model found no words it knows in this text. Try a longer text in English or Arabic.",
      errDownload: "The model could not download. Check your connection and try again.",
      errGeneric: "This text could not be analyzed.",
      claimLabel: "Claim", claimPh: "Type the claim in Arabic, e.g. منظمة الصحة العالمية تقول إن الكحول لا يقتل كورونا",
      claimNote: "Searches 4,633 Arabic claims checked by Misbar, Fatabyyano and AFP between 2016 and 2021. No match does not mean the claim is true.",
      search: "Search fact-checks", searching: "Searching…",
      claimEmpty: "The closest published fact-checks appear here, each linking to its original report.",
      claimShort: "Type a claim of at least 15 characters.",
      claimArabic: "The claims database is in Arabic. Type the claim in Arabic.",
      claimFail: "The claims database could not load. Check your connection and try again.",
      claimNone: (p) => `No fact-check found for this claim. The closest result is only ${p}% similar. That doesn’t make it true or false: the database covers 2016–2021 only.`,
      claimSimilar: "These results are similar, not exact matches. Make sure they are about the same claim.",
      similarity: "Similarity", readReport: "Read the report",
      vF: "False", vP: "Partly false", vT: "True", vS: "Satire", vU: "Unverifiable",
      methodTitle: "How it works, and what it can’t do",
      m1t: "Reading the style",
      m1: "Two text classifiers, one per language, trained on tens of thousands of labelled articles. The model picks up phrasing and vocabulary patterns, gives a confidence score and shows the words that influenced it.",
      fEn: "English", fEnV: "99.1% accuracy on the ISOT dataset", fAr: "Arabic", fArV: "84.7% accuracy on 54,878 test articles",
      m2t: "Searching fact-checks",
      m2: "Compares your claim with AraFacts, a collection of Arabic fact-checkers’ reports, and shows the closest matches with the checker’s verdict and a link to the report.",
      m3t: "Limits",
      m3: "The model doesn’t know facts and doesn’t check sources. The Arabic data was labelled by the publishing site’s credibility, not by checking each story, so treat the result as a first signal and always go to a trusted source before sharing.",
      privacy: "No text is sent to a server: the models download once and run on your device.",
      credits: "Claims database: AraFacts (Sheikh Ali et al., 2021), CC BY-NC 4.0. Training data: ISOT Fake News, and Arabic Fake News from Hugging Face."
    }
  };
  let lang = "ar";
  try { const saved = localStorage.getItem("veritas-lang"); if (saved === "en" || saved === "ar") lang = saved; } catch {}
  const t = (key, ...args) => { const v = T[lang][key]; return typeof v === "function" ? v(...args) : v; };
  function apply() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.title = t("title");
    document.querySelectorAll("[data-i18n]").forEach((el) => { const v = t(el.dataset.i18n); if (v) el.textContent = v; });
    document.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    const btn = document.getElementById("lang-toggle");
    btn.textContent = t("toggle"); btn.lang = lang === "ar" ? "en" : "ar";
  }
  function set(next) { lang = next; try { localStorage.setItem("veritas-lang", lang); } catch {} apply(); }
  return { t, apply, set, get lang() { return lang; }, T };
})();
