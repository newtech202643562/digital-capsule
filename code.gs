/**
 * ============================================================
 *  الكبسولة الرقمية — الخادم (Google Apps Script)
 *  د. محمد محسن رمضان — أكاديمية الأهرام الدولية
 * ------------------------------------------------------------
 *  البوابة: كود فاوتشر فقط. لا بيانات تُرسل للواجهة قبل التحقق.
 *  الملفات المطلوبة في المشروع: Code.gs (هذا الملف) + Index.html
 *  التشغيل: نفّذ الدالة setup() مرة واحدة، ثم Deploy كـ Web app.
 * ============================================================
 */

/** مفاتيح وثوابت */
var PROP_SHEET_ID = 'KAPSULA_SHEET_ID';
var SHEET_AI = 'Ai';
var SHEET_SEC = 'Cybersecurity';
var SHEET_VOUCHERS = 'Vouchers';

var SESSION_TTL_SECONDS = 1800;        // عمر الجلسة: 30 دقيقة
var MAX_FAILED_ATTEMPTS = 30;          // عتبة التباطؤ العام (لا تمنع الأكواد الصحيحة)
var LOCK_WINDOW_SECONDS = 600;         // نافذة القفل: 10 دقائق
var MAX_ATTEMPTS_PER_CODE = 5;         // أقصى محاولات فاشلة على الكود نفسه
var FAIL_DELAY_MS = 400;               // تأخير ثابت عند الفشل لإبطاء التخمين
var GLOBAL_DELAY_MS = 1500;            // تأخير إضافي عند تجاوز العتبة العامة

var HEADERS_AI = ['المعرف', 'الاسم', 'الرابط', 'الوصف', 'التصنيف', 'الوسم', 'مفعّل'];
var HEADERS_VOUCHERS = ['الكود', 'مفعّل', 'تاريخ الانتهاء', 'الحد الأقصى للاستخدام', 'عدد الاستخدامات', 'ملاحظات'];

/** خريطة أيقونات التصنيفات */
var ICONS = {
  'محادثة': '💬', 'بحث': '🔎', 'كتابة': '✍️', 'صور': '🖼️', 'فيديو': '🎬',
  'صوت': '🎙️', 'برمجة': '💻', 'إنتاجية': '⚙️',
  'فحص الملفات والروابط': '🧪', 'كلمات المرور': '🔑', 'المصادقة الثنائية': '🔐',
  'التشفير': '🔒', 'الشبكات': '🌐', 'تحليل البرمجيات الخبيثة': '🦠',
  'اختبار الاختراق': '🎯', 'الخصوصية': '🕵️', 'حماية الأطفال': '🧒',
  'التعلّم والأخبار': '📚', 'حماية الحسابات': '👤'
};

/** ====== البيانات الأولية: تُكتب في الشيت عند تشغيل setup() ====== */
var AI_TOOLS = [
  { id: "tda02af4f64", name: "ChatGPT", url: "https://chatgpt.com", cat: "محادثة", tag: "free", desc: "مساعد محادثة من OpenAI يفهم العربية ويجيب عن الأسئلة، ويحلّل الملفات والصور، ويولّد الصور داخل المحادثة." },
  { id: "tb6079f993e", name: "Claude", url: "https://claude.ai", cat: "محادثة", tag: "free", desc: "مساعد من Anthropic يتفوّق في تحليل المستندات الطويلة والكتابة المنظّمة والبرمجة، ويقبل رفع ملفات PDF والصور." },
  { id: "te6e550ecd4", name: "Google Gemini", url: "https://gemini.google.com", cat: "محادثة", tag: "free", desc: "مساعد جوجل المدمج مع حسابك: يبحث في الويب، ويقرأ صورك ومستنداتك، ويولّد الصور والفيديو القصير." },
  { id: "t13d99fd957", name: "Microsoft Copilot", url: "https://copilot.microsoft.com", cat: "محادثة", tag: "free", desc: "مساعد مايكروسوفت المبني على نماذج GPT: يبحث في الويب مع المصادر، ويولّد الصور، ويعمل داخل Word وExcel." },
  { id: "t9336ef9971", name: "DeepSeek", url: "https://chat.deepseek.com", cat: "محادثة", tag: "free", desc: "نموذج صيني قوي في الرياضيات والبرمجة، وله وضع تفكير منطقي خطوة بخطوة، ومجاني للاستخدام." },
  { id: "t052b330935", name: "Grok", url: "https://grok.com", cat: "محادثة", tag: "paid", desc: "مساعد من xAI مرتبط بمنصة X، يجيب بأسلوب مباشر ويقرأ المنشورات الحديثة، ويولّد الصور." },
  { id: "tf4cb1a9fbc", name: "Qwen Chat", url: "https://chat.qwen.ai", cat: "محادثة", tag: "free", desc: "مساعد من علي بابا يدعم العربية جيدًا، ويقرأ المستندات والصور، ويولّد صورًا وفيديو قصيرًا مجانًا." },
  { id: "t4ae375359c", name: "Meta AI", url: "https://www.meta.ai", cat: "محادثة", tag: "free", desc: "مساعد ميتا داخل واتساب وإنستجرام وفيسبوك، يجيب عن الأسئلة ويولّد الصور ويحرّرها بأمر نصي." },
  { id: "t4168daa291", name: "HuggingChat", url: "https://huggingface.co/chat", cat: "محادثة", tag: "oss", desc: "واجهة محادثة مفتوحة المصدر تتيح تجربة نماذج متعددة من Hugging Face دون حساب مدفوع." },
  { id: "taee8ec91f8", name: "Kimi", url: "https://www.kimi.com", cat: "محادثة", tag: "free", desc: "مساعد من Moonshot يقرأ مستندات طويلة جدًا ويخلّصها، ويتعامل مع الروابط والملفات العربية." },
  { id: "t9e373b1977", name: "Perplexity", url: "https://www.perplexity.ai", cat: "بحث", tag: "free", desc: "محرك بحث بالذكاء الاصطناعي يجيب مع ذكر المصادر والروابط، ويصلح للتحقق من الأخبار والأرقام." },
  { id: "t8a85302d7d", name: "You.com", url: "https://you.com", cat: "بحث", tag: "free", desc: "محرك بحث ذكي يجمع نتائج الويب مع نماذج لغوية، ويسمح بمقارنة إجابات عدة نماذج في وقت واحد." },
  { id: "td9093c4f68", name: "Consensus", url: "https://consensus.app", cat: "بحث", tag: "free", desc: "محرك بحث أكاديمي يعتمد على الدراسات المحكّمة ويستخرج خلاصة ما تقوله الأبحاث عن سؤالك." },
  { id: "teb920bf6b3", name: "Elicit", url: "https://elicit.com", cat: "بحث", tag: "free", desc: "مساعد مراجعة أدبية يستخرج من الأوراق العلمية السؤال والمنهج والعيّنة والنتيجة في جدول قابل للتصدير." },
  { id: "t8dba5af09d", name: "Semantic Scholar", url: "https://www.semanticscholar.org", cat: "بحث", tag: "free", desc: "محرك بحث علمي مجاني من معهد ألن يربط الأوراق بالاستشهادات ويقترح أبحاثًا ذات صلة." },
  { id: "t1b97f1a290", name: "Scite", url: "https://scite.ai", cat: "بحث", tag: "paid", desc: "يبيّن هل الأوراق الأخرى تدعم ورقة علمية أم تعارضها، عبر تحليل سياق الاستشهادات." },
  { id: "t4b79bf8e24", name: "Connected Papers", url: "https://www.connectedpapers.com", cat: "بحث", tag: "free", desc: "يرسم خريطة بصرية للأوراق المرتبطة ببحث معيّن لتكتشف الأدبيات القريبة بسرعة." },
  { id: "t142a04d5fc", name: "NotebookLM", url: "https://notebooklm.google.com", cat: "بحث", tag: "free", desc: "يستوعب مستنداتك وملفاتك ومقاطعك ويجيب منها فقط، وينتج ملخصًا صوتيًا على شكل حوار." },
  { id: "tc807213921", name: "Wolfram Alpha", url: "https://www.wolframalpha.com", cat: "بحث", tag: "free", desc: "محرك حسابي يحل المعادلات والتفاضل والإحصاء وتحويل الوحدات، ويعرض خطوات الحل والرسوم." },
  { id: "t8a97f99ddf", name: "ResearchRabbit", url: "https://www.researchrabbit.ai", cat: "بحث", tag: "free", desc: "أداة تتبّع الأدبيات: تبني مكتبتك وتنبّهك بالأوراق الجديدة المرتبطة باهتمامك." },
  { id: "t218979cac8", name: "Grammarly", url: "https://www.grammarly.com", cat: "كتابة", tag: "free", desc: "يصحّح قواعد الإنجليزية وإملاءها وأسلوبها أثناء الكتابة في المتصفح والوورد، ويقترح صياغة أوضح." },
  { id: "td707be712c", name: "QuillBot", url: "https://quillbot.com", cat: "كتابة", tag: "free", desc: "يعيد صياغة النصوص ويلخّصها ويصحّح قواعدها، ويفيد في تحسين المسودات قبل النشر." },
  { id: "tbee6486a49", name: "DeepL", url: "https://www.deepl.com", cat: "كتابة", tag: "free", desc: "مترجم آلي دقيق في الجمل السياقية، يدعم العربية والإنجليزية ولغات أوروبية كثيرة مع ترجمة الملفات." },
  { id: "t6cdcacaa76", name: "Copy.ai", url: "https://www.copy.ai", cat: "كتابة", tag: "paid", desc: "يولّد نصوصًا تسويقية وإعلانات ورسائل بريد ووصف منتجات من وصف قصير لما تريده." },
  { id: "t312ed6cb9a", name: "Jasper", url: "https://www.jasper.ai", cat: "كتابة", tag: "paid", desc: "منصة كتابة تسويقية للفرق: قوالب للمحتوى، ونبرة علامة تجارية موحّدة، ومراجعة أسلوب." },
  { id: "t8d66cdf624", name: "Rytr", url: "https://rytr.me", cat: "كتابة", tag: "free", desc: "كاتب آلي اقتصادي ينتج فقرات ورسائل وعناوين بلغات متعددة مع ضبط النبرة والطول." },
  { id: "t02906e7bfb", name: "Wordtune", url: "https://www.wordtune.com", cat: "كتابة", tag: "free", desc: "يعيد صياغة الجملة الإنجليزية بعدة بدائل: أقصر، أوضح، أو أكثر رسمية، أثناء الكتابة." },
  { id: "taa73734261", name: "LanguageTool", url: "https://languagetool.org", cat: "كتابة", tag: "free", desc: "مدقّق قواعد وإملاء مفتوح المصدر يدعم العربية والإنجليزية، ويعمل كإضافة للمتصفح." },
  { id: "tfd13781f47", name: "Midjourney", url: "https://www.midjourney.com", cat: "صور", tag: "paid", desc: "مولّد صور فني عالي الجودة يعمل بأوامر نصية داخل موقعه أو ديسكورد، ويتفوّق في الأسلوب الجمالي." },
  { id: "tb765a8b1d1", name: "Leonardo AI", url: "https://leonardo.ai", cat: "صور", tag: "free", desc: "استوديو توليد صور بنماذج متعددة وأدوات تحرير وتوسيع للصورة، مع رصيد مجاني يومي." },
  { id: "t81d0d6fe6a", name: "Adobe Firefly", url: "https://firefly.adobe.com", cat: "صور", tag: "free", desc: "مولّد صور من أدوبي مدرَّب على محتوى مرخّص، ومدمج في فوتوشوب وإليستريتور لتعبئة الأجزاء وتوسيعها." },
  { id: "t078eb582df", name: "Ideogram", url: "https://ideogram.ai", cat: "صور", tag: "free", desc: "مولّد صور بارع في كتابة النصوص داخل الصورة، مناسب للشعارات والملصقات والبطاقات." },
  { id: "tfd57727f7d", name: "Recraft", url: "https://www.recraft.ai", cat: "صور", tag: "free", desc: "مصمّم صور متجهية وأيقونات ورسوم مسطّحة قابلة للتعديل، مع الحفاظ على هوية بصرية موحّدة." },
  { id: "t165bcba729", name: "Playground", url: "https://playground.com", cat: "صور", tag: "free", desc: "محرّر صور بالذكاء الاصطناعي: توليد، تحرير موضعي، إزالة خلفية، وتصميم منشورات." },
  { id: "td96006627b", name: "Black Forest Labs", url: "https://bfl.ai", cat: "صور", tag: "oss", desc: "مطوّرو نموذج FLUX لتوليد الصور، بأوزان مفتوحة وواجهة تجريبية دقيقة في تفاصيل النص." },
  { id: "tafcc930652", name: "Canva", url: "https://www.canva.com", cat: "صور", tag: "free", desc: "منصة تصميم شعبية فيها أدوات ذكاء اصطناعي لتوليد الصور والخلفيات وكتابة النصوص وتفريغ الخلفية." },
  { id: "t992ebf8175", name: "Krea", url: "https://www.krea.ai", cat: "صور", tag: "free", desc: "توليد وتحرير صور في الوقت الحقيقي أثناء الرسم أو الكتابة، مع تحسين الدقة والتفاصيل." },
  { id: "t09cf59b5ca", name: "Clipdrop", url: "https://clipdrop.co", cat: "صور", tag: "free", desc: "مجموعة أدوات صور سريعة: إزالة خلفية، تنظيف العناصر، تكبير الدقة، وتفريغ النص من الصور." },
  { id: "t5727df705b", name: "Upscayl", url: "https://upscayl.org", cat: "صور", tag: "oss", desc: "برنامج مفتوح المصدر لرفع دقة الصور القديمة أو الصغيرة، يعمل على جهازك دون إرسالها للإنترنت." },
  { id: "td61700194c", name: "Runway", url: "https://runwayml.com", cat: "فيديو", tag: "free", desc: "استوديو فيديو بالذكاء الاصطناعي: توليد مقاطع من نص أو صورة، وإزالة خلفية، وتحريك الكاميرا." },
  { id: "tfd6fe9edf6", name: "Pika", url: "https://pika.art", cat: "فيديو", tag: "free", desc: "توليد مقاطع فيديو قصيرة من نص أو صورة، مع تعديلات مثل تغيير الملابس أو إضافة تأثيرات." },
  { id: "t1d6eda5c47", name: "Luma Dream Machine", url: "https://lumalabs.ai/dream-machine", cat: "فيديو", tag: "free", desc: "مولّد فيديو من نص وصور بحركة كاميرا واقعية ومدة أطول نسبيًا." },
  { id: "tf263e5030b", name: "Synthesia", url: "https://www.synthesia.io", cat: "فيديو", tag: "paid", desc: "فيديو تدريبي بمذيع افتراضي ينطق نصك بلغات كثيرة، مناسب للشرح المؤسسي." },
  { id: "ta50b3b0921", name: "HeyGen", url: "https://www.heygen.com", cat: "فيديو", tag: "paid", desc: "مذيع افتراضي ودبلجة فيديو بلغات متعددة مع مزامنة الشفاه، وتحويل النص إلى فيديو." },
  { id: "t9ecefd35e4", name: "Kling AI", url: "https://klingai.com", cat: "فيديو", tag: "free", desc: "مولّد فيديو قوي في الحركة الواقعية والتحكم في المشهد، مع رصيد مجاني يومي." },
  { id: "td11e92ed9c", name: "Hailuo AI", url: "https://hailuoai.video", cat: "فيديو", tag: "free", desc: "مولّد فيديو ينتج مقاطع قصيرة بحركة سلسة من صورة أو وصف نصي." },
  { id: "t1707eb8341", name: "Descript", url: "https://www.descript.com", cat: "فيديو", tag: "free", desc: "محرّر فيديو وبودكاست يعمل بتحرير النص المكتوب: تحذف كلمة فيُحذف مقطعها، مع إزالة الحشو الصوتي." },
  { id: "tccd6ad0646", name: "CapCut", url: "https://www.capcut.com", cat: "فيديو", tag: "free", desc: "محرّر فيديو للموبايل والحاسب فيه ترجمة تلقائية وتفريغ صوتي وتأثيرات وتوليد نصوص." },
  { id: "t5dd2daca06", name: "OpusClip", url: "https://www.opus.pro", cat: "فيديو", tag: "free", desc: "يقطّع الفيديو الطويل إلى مقاطع قصيرة جاهزة للنشر مع ترجمة وتتبّع للمتحدث." },
  { id: "tdfab8352bb", name: "VEED", url: "https://www.veed.io", cat: "فيديو", tag: "free", desc: "تحرير فيديو في المتصفح مع ترجمة تلقائية وتسجيل شاشة وتحسين الصوت بضغطة." },
  { id: "tdb294b56b3", name: "ElevenLabs", url: "https://elevenlabs.io", cat: "صوت", tag: "free", desc: "توليد أصوات بشرية واقعية بلغات كثيرة بينها العربية، واستنساخ الصوت، ودبلجة الفيديو." },
  { id: "t9e9db2e08f", name: "Suno", url: "https://suno.com", cat: "صوت", tag: "free", desc: "يولّد أغنية كاملة بكلمات وغناء وآلات من وصف نصي، بأسلوب موسيقي تحدده." },
  { id: "te9db615d7a", name: "Udio", url: "https://www.udio.com", cat: "صوت", tag: "free", desc: "مولّد موسيقى وغناء من نص، مع إمكانية تمديد المقطع وتعديل أجزائه." },
  { id: "tcd6a96b225", name: "Murf AI", url: "https://murf.ai", cat: "صوت", tag: "paid", desc: "استوديو تعليق صوتي: تحويل النص إلى كلام بأصوات احترافية وضبط النبرة والسرعة والمدة." },
  { id: "t7fe7e3df1f", name: "PlayHT", url: "https://play.ht", cat: "صوت", tag: "free", desc: "مولّد كلام واقعي بواجهة برمجية، يدعم استنساخ الصوت وأصواتًا متعددة بلغات كثيرة." },
  { id: "t296f1d17f3", name: "Adobe Podcast", url: "https://podcast.adobe.com", cat: "صوت", tag: "free", desc: "ينقي تسجيل الصوت من الصدى والضجيج ويجعله كأنه مسجّل في استوديو، مع تفريغ نصي مجاني." },
  { id: "t4a3141e521", name: "OpenAI Whisper", url: "https://github.com/openai/whisper", cat: "صوت", tag: "oss", desc: "نموذج تفريغ صوتي مفتوح المصدر يدعم العربية ويحوّل الكلام إلى نص، ويعمل محليًا على جهازك." },
  { id: "t7eec0ec7be", name: "Otter.ai", url: "https://otter.ai", cat: "صوت", tag: "free", desc: "يفرّغ الاجتماعات والمحاضرات نصيًا في الوقت الحقيقي ويلخّصها ويستخرج المهام، وتركيزه على الإنجليزية." },
  { id: "t3ce1e70d82", name: "LALAL.AI", url: "https://www.lalal.ai", cat: "صوت", tag: "paid", desc: "يفصل الغناء عن الموسيقى ويعزل الآلات من أي مقطع صوتي بدقة عالية." },
  { id: "ta2d570db9d", name: "Moises", url: "https://moises.ai", cat: "صوت", tag: "free", desc: "يفصل مسارات الأغنية (غناء، طبول، بيس) ويغيّر المقام والسرعة، وهو مفيد للموسيقيين." },
  { id: "tec57d26d0b", name: "GitHub Copilot", url: "https://github.com/features/copilot", cat: "برمجة", tag: "paid", desc: "مساعد برمجة داخل محرّر الأكواد يكمل الكود ويشرحه ويكتب الاختبارات، وله طبقة محادثة." },
  { id: "t94e2b6dc31", name: "Cursor", url: "https://cursor.com", cat: "برمجة", tag: "free", desc: "محرّر أكواد مبني على VS Code مع ذكاء اصطناعي يفهم المشروع كاملًا ويعدّل ملفات متعددة." },
  { id: "t4426d32484", name: "Windsurf", url: "https://windsurf.com", cat: "برمجة", tag: "free", desc: "بيئة تطوير بمساعد ذكي ينفّذ مهامًا متسلسلة على المشروع ويصلح الأخطاء تلقائيًا." },
  { id: "tbf69132f13", name: "Replit", url: "https://replit.com", cat: "برمجة", tag: "free", desc: "بيئة برمجة سحابية فيها وكيل يبني تطبيقات كاملة وينشرها من وصف نصي." },
  { id: "t1c481afa14", name: "Lovable", url: "https://lovable.dev", cat: "برمجة", tag: "free", desc: "يبني تطبيقات ويب كاملة (واجهة وقاعدة بيانات) من وصف نصي، مع معاينة ونشر مباشر." },
  { id: "t47c63cfdab", name: "v0", url: "https://v0.dev", cat: "برمجة", tag: "free", desc: "من Vercel: يولّد واجهات React وTailwind جاهزة من وصف أو صورة، مع كود قابل للنسخ." },
  { id: "t19eb78051c", name: "Bolt", url: "https://bolt.new", cat: "برمجة", tag: "free", desc: "بيئة برمجة في المتصفح تبني وتشغّل مشروعًا كاملًا من وصف نصي، وتدعم الحزم وتنشر بضغطة." },
  { id: "td57801422b", name: "Aider", url: "https://aider.chat", cat: "برمجة", tag: "oss", desc: "مساعد برمجة في الطرفية يعدّل ملفات مستودعك مباشرة ويسجّل التغييرات في Git." },
  { id: "t0d998d5fba", name: "Continue", url: "https://www.continue.dev", cat: "برمجة", tag: "oss", desc: "إضافة مفتوحة المصدر لمحرّرات الأكواد تتيح ربط أي نموذج محلي أو سحابي للمساعدة في الكود." },
  { id: "tae0df63eb9", name: "Ollama", url: "https://ollama.com", cat: "برمجة", tag: "oss", desc: "يشغّل نماذج لغوية مفتوحة على جهازك بأمر واحد، دون إرسال بياناتك إلى أي خدمة خارجية." },
  { id: "tfa159ea923", name: "LM Studio", url: "https://lmstudio.ai", cat: "برمجة", tag: "free", desc: "واجهة رسومية لتحميل النماذج المفتوحة وتشغيلها محليًا، مع خادم متوافق مع واجهة OpenAI." },
  { id: "t9564f66ddc", name: "Hugging Face", url: "https://huggingface.co", cat: "برمجة", tag: "free", desc: "أكبر مستودع للنماذج والبيانات المفتوحة، مع مساحات تجريبية لتشغيل النماذج في المتصفح." },
  { id: "t62efd4eae6", name: "Zapier", url: "https://zapier.com", cat: "إنتاجية", tag: "paid", desc: "يربط التطبيقات ببعضها بأتمتة من نوع إذا حدث كذا نفّذ كذا، وفيه خطوات مدعومة بالذكاء الاصطناعي." },
  { id: "te8a3e9180b", name: "Make", url: "https://www.make.com", cat: "إنتاجية", tag: "free", desc: "أتمتة بصرية على شكل مخططات لربط الخدمات ونقل البيانات ومعالجتها بخطوات متعددة." },
  { id: "t2b29777c0b", name: "n8n", url: "https://n8n.io", cat: "إنتاجية", tag: "oss", desc: "أتمتة سير عمل مفتوحة المصدر تستضيفها بنفسك، مع عقد للذكاء الاصطناعي ووكلاء." },
  { id: "t273d17db40", name: "Notion AI", url: "https://www.notion.com/product/ai", cat: "إنتاجية", tag: "paid", desc: "مساعد داخل Notion يكتب ويلخّص ويجيب من صفحات فريقك وقواعد بياناته." },
  { id: "tc9c4efad19", name: "Gamma", url: "https://gamma.app", cat: "إنتاجية", tag: "free", desc: "يبني عروضًا تقديمية ومستندات وصفحات ويب من نص أو ملف، بتصميم تلقائي متجاوب." },
  { id: "t4f7d2d2d25", name: "Fireflies.ai", url: "https://fireflies.ai", cat: "إنتاجية", tag: "free", desc: "يحضر اجتماعاتك ويفرّغها ويلخّصها ويستخرج القرارات والمهام ويرسلها للفريق." },
  { id: "t20e91679cb", name: "ChatPDF", url: "https://www.chatpdf.com", cat: "إنتاجية", tag: "free", desc: "ارفع ملف PDF واسأله عنه بالعربية، فيجيب بالمقتطف ورقم الصفحة التي ورد فيها." },
  { id: "t5ddce37cdf", name: "Monica", url: "https://monica.im", cat: "إنتاجية", tag: "free", desc: "مساعد في المتصفح يجاورك في أي صفحة للتلخيص والترجمة والكتابة، ويجمع نماذج متعددة." },
  { id: "taf0c936eff", name: "Taskade", url: "https://www.taskade.com", cat: "إنتاجية", tag: "free", desc: "مساحة عمل للمهام والملاحظات بمساعد ذكاء اصطناعي يولّد الخطط والمهام الفرعية." }
];

var SEC_TOOLS = [
  { id: "t7dae639787", name: "VirusTotal", url: "https://www.virustotal.com", cat: "فحص الملفات والروابط", tag: "free", desc: "يفحص الملفات والروابط والمواقع بأكثر من سبعين محرّك مكافحة فيروسات ويربطها بنتائج مختبرات الأمان." },
  { id: "t246d569978", name: "Hybrid Analysis", url: "https://www.hybrid-analysis.com", cat: "فحص الملفات والروابط", tag: "free", desc: "يحلّل الملفات المشبوهة في بيئة معزولة ويعرض سلوكها واتصالاتها الشبكية في تقرير مجاني." },
  { id: "t3a525e3336", name: "ANY.RUN", url: "https://any.run", cat: "فحص الملفات والروابط", tag: "free", desc: "صندوق رملي تفاعلي تشاهد فيه سلوك الملف الخبيث مباشرة، مع نسخة مجانية للاستخدام الشخصي." },
  { id: "tea8892217e", name: "Joe Sandbox", url: "https://www.joesandbox.com", cat: "فحص الملفات والروابط", tag: "free", desc: "تحليل آلي عميق للبرمجيات الخبيثة: العمليات وسجل النظام والشبكة ومؤشرات الاختراق." },
  { id: "t5d5efaf4fd", name: "Filescan.io", url: "https://www.filescan.io", cat: "فحص الملفات والروابط", tag: "free", desc: "فحص سريع للملفات مع استخراج المؤشرات وتحليل الثغرات وسلوك الملف داخل تقرير واحد." },
  { id: "t1d3f6266df", name: "MetaDefender", url: "https://metadefender.com", cat: "فحص الملفات والروابط", tag: "free", desc: "يفحص الملفات والروابط بعشرات المحركات ويعرض تفاصيل كل محرك على حدة." },
  { id: "t23626e0207", name: "Kaspersky OpenTIP", url: "https://opentip.kaspersky.com", cat: "فحص الملفات والروابط", tag: "free", desc: "بوابة كاسبرسكي المفتوحة لفحص الملفات والروابط وعناوين IP ومعرفة سمعتها." },
  { id: "t9b4f8ebbe4", name: "urlscan.io", url: "https://urlscan.io", cat: "فحص الملفات والروابط", tag: "free", desc: "يفتح الموقع في متصفح آمن ويصوّر ما يحدث: الطلبات والنطاقات والسكربتات المخفية." },
  { id: "tcf88800925", name: "URLVoid", url: "https://www.urlvoid.com", cat: "فحص الملفات والروابط", tag: "free", desc: "يجمع سمعة الموقع من عشرات قواعد البيانات ويحذّرك إن كان مرتبطًا باحتيال أو برمجيات خبيثة." },
  { id: "t0b24a99103", name: "Sucuri SiteCheck", url: "https://sitecheck.sucuri.net", cat: "فحص الملفات والروابط", tag: "free", desc: "فحص سريع لأي موقع: هل أُصيب ببرمجية خبيثة أو حقن أو انتحال، مع تقرير مجاني." },
  { id: "t4c3efe8e17", name: "Norton Safe Web", url: "https://safeweb.norton.com", cat: "فحص الملفات والروابط", tag: "free", desc: "يعرض تقييم نورتون لسمعة الموقع وتجارب المستخدمين وتحذيرات الاحتيال." },
  { id: "tf320037efe", name: "ScamAdviser", url: "https://www.scamadviser.com", cat: "فحص الملفات والروابط", tag: "free", desc: "يقيّم متجرًا أو موقعًا: عمر النطاق والبلد وآراء المستخدمين ومؤشرات الاحتيال." },
  { id: "t1dea9e1a7a", name: "PhishTank", url: "https://phishtank.org", cat: "فحص الملفات والروابط", tag: "free", desc: "قاعدة بيانات مجتمعية لروابط التصيّد المعروفة، تتيح التحقق منها والإبلاغ عن الجديد." },
  { id: "tc25e049b8d", name: "URLhaus", url: "https://urlhaus.abuse.ch", cat: "فحص الملفات والروابط", tag: "free", desc: "قائمة حيّة لروابط توزيع البرمجيات الخبيثة يحدّثها باحثون آليًا على مدار الساعة." },
  { id: "t4ea5f08b00", name: "Fortiguard", url: "https://www.fortiguard.com/webfilter", cat: "فحص الملفات والروابط", tag: "free", desc: "يصنّف أي رابط حسب فئته (تعليمي أو احتيال أو محتوى غير لائق) قبل أن تفتحه." },
  { id: "td55b774dc0", name: "Cisco Talos", url: "https://talosintelligence.com", cat: "فحص الملفات والروابط", tag: "free", desc: "سمعة المواقع والبريد من فريق أبحاث سيسكو، مع فحص الملفات المشبوهة." },
  { id: "t59c8278c21", name: "Have I Been Pwned", url: "https://haveibeenpwned.com", cat: "كلمات المرور", tag: "free", desc: "ابحث ببريدك أو رقم هاتفك هل ظهر في تسريبات بيانات معروفة، واشترك في تنبيهات التسريب." },
  { id: "ta19bbf4245", name: "Bitwarden", url: "https://bitwarden.com", cat: "كلمات المرور", tag: "free", desc: "مدير كلمات مرور مفتوح المصدر بخطة مجانية سخية، يعمل على كل الأجهزة ويملأ الحقول تلقائيًا." },
  { id: "t5c49bc489f", name: "1Password", url: "https://1password.com", cat: "كلمات المرور", tag: "paid", desc: "مدير كلمات مرور للمستخدم والفرق مع مفتاح أمان مادي ومشاركة آمنة وسجل تدقيق." },
  { id: "t7480ad1c24", name: "KeePassXC", url: "https://keepassxc.org", cat: "كلمات المرور", tag: "oss", desc: "مدير كلمات مرور مفتوح المصدر يحفظ القاعدة محليًا في ملف مشفّر تملكه وحدك." },
  { id: "t30ff199ec8", name: "Proton Pass", url: "https://proton.me/pass", cat: "كلمات المرور", tag: "free", desc: "مدير كلمات مرور مشفّر من بروتون، مع مرادفات بريد تخفي عنوانك الحقيقي." },
  { id: "t087794e097", name: "Dashlane", url: "https://www.dashlane.com", cat: "كلمات المرور", tag: "paid", desc: "مدير كلمات مرور فيه تنبيهات اختراق وتقارير صحة كلمات المرور وتعبئة تلقائية." },
  { id: "t13deef833d", name: "NordPass", url: "https://nordpass.com", cat: "كلمات المرور", tag: "free", desc: "مدير كلمات مرور سهل الاستخدام مع فحص للتسريبات وقاعدة بيانات مشفّرة." },
  { id: "tb6f46410e3", name: "Password Monster", url: "https://www.passwordmonster.com", cat: "كلمات المرور", tag: "free", desc: "يقدّر زمن كسر كلمة المرور ويبيّن نقاط ضعفها، دون أن يرسل الكلمة إلى أي جهة." },
  { id: "tfeb9b12b5d", name: "Mozilla Monitor", url: "https://monitor.mozilla.org", cat: "كلمات المرور", tag: "free", desc: "يراقب تسريبات بريدك ويعطيك خطوات إصلاح مرتّبة لكل تسريب، من مؤسسة موزيلا." },
  { id: "t33e45bcba4", name: "CrackStation", url: "https://crackstation.net", cat: "كلمات المرور", tag: "free", desc: "يكشف كلمات المرور من بصماتها لمجموعة ضخمة من القواميس، مفيد للتحقق من قوة التخزين." },
  { id: "t09f52284dd", name: "Ente Auth", url: "https://ente.io/auth", cat: "المصادقة الثنائية", tag: "oss", desc: "تطبيق رموز مصادقة ثنائية مفتوح المصدر مع نسخ احتياطي مشفّر ومزامنة بين الأجهزة." },
  { id: "td15ad74a22", name: "Aegis Authenticator", url: "https://getaegis.app", cat: "المصادقة الثنائية", tag: "oss", desc: "تطبيق رموز تحقق لأندرويد مفتوح المصدر مع نسخ احتياطي محلي مشفّر وتصدير آمن." },
  { id: "ted2c41b831", name: "2FAS", url: "https://2fas.com", cat: "المصادقة الثنائية", tag: "oss", desc: "تطبيق مصادقة مفتوح المصدر بمزامنة سحابية اختيارية وإضافة للمتصفح." },
  { id: "tf5e9ceea88", name: "Yubico", url: "https://www.yubico.com", cat: "المصادقة الثنائية", tag: "paid", desc: "مفاتيح أمان مادية تحمي الحساب حتى لو سُرقت كلمة المرور، وتدعم معيار FIDO2." },
  { id: "tddf3e53e2f", name: "Authy", url: "https://authy.com", cat: "المصادقة الثنائية", tag: "free", desc: "تطبيق رموز مصادقة يعمل على عدة أجهزة مع نسخ احتياطي مشفّر." },
  { id: "td1caf4b5e3", name: "CyberChef", url: "https://gchq.github.io/CyberChef/", cat: "التشفير", tag: "oss", desc: "مختبر تشفير وترميز في المتصفح: فك Base64 وتحليل البصمات وفك الضغط وتنفيذ سلاسل عمليات مركّبة." },
  { id: "td4be297e5a", name: "dCode", url: "https://www.dcode.fr/en", cat: "التشفير", tag: "free", desc: "أدوات فك شفرات وألغاز تاريخية ورياضية وترميزات، مع شرح طريقة الحل خطوة بخطوة." },
  { id: "t6801ab7925", name: "Cryptomator", url: "https://cryptomator.org", cat: "التشفير", tag: "oss", desc: "يشفّر ملفاتك قبل رفعها إلى السحابة، فيبقى المحتوى غير مقروء حتى لمزوّد الخدمة." },
  { id: "t29c1ec0b58", name: "VeraCrypt", url: "https://www.veracrypt.fr", cat: "التشفير", tag: "oss", desc: "تشفير أقراص وأوعية كاملة بمستوى مؤسسي، وهو بديل مفتوح المصدر لـ BitLocker." },
  { id: "tead9ff885d", name: "GnuPG", url: "https://gnupg.org", cat: "التشفير", tag: "oss", desc: "يشفّر البريد والملفات ويوقّعها رقميًا وفق معيار OpenPGP." },
  { id: "t23391eec96", name: "7-Zip", url: "https://www.7-zip.org", cat: "التشفير", tag: "oss", desc: "أرشفة وضغط مع تشفير AES-256 للملفات والنسخ الاحتياطية بكلمة مرور قوية." },
  { id: "t56935abf70", name: "age", url: "https://age-encryption.org", cat: "التشفير", tag: "oss", desc: "أداة تشفير حديثة وبسيطة للملفات بمفاتيح عامة، بديل عملي لـ GPG في النسخ الاحتياطي." },
  { id: "t83994bae68", name: "Wireshark", url: "https://www.wireshark.org", cat: "الشبكات", tag: "oss", desc: "محلّل حزم الشبكة الأول: يعرض كل حزمة تمرّ على جهازك ويفكّ بروتوكولاتها لتحليلها." },
  { id: "t49e2836ed3", name: "Nmap", url: "https://nmap.org", cat: "الشبكات", tag: "oss", desc: "ماسح المنافذ والشبكات المعياري لمعرفة الأجهزة والخدمات المفتوحة على أي شبكة." },
  { id: "t2ba60b17f8", name: "Fing", url: "https://www.fing.com", cat: "الشبكات", tag: "free", desc: "تطبيق يكتشف كل جهاز على شبكتك المنزلية ويعرض اسمه ونوعه ومنافذه المفتوحة." },
  { id: "tf3e1549d6b", name: "Angry IP Scanner", url: "https://angryip.org", cat: "الشبكات", tag: "oss", desc: "ماسح سريع لعناوين IP والمنافذ يعمل على ويندوز ولينكس وماك بلا تثبيت معقّد." },
  { id: "t0616d426bd", name: "Ping.eu", url: "https://ping.eu", cat: "الشبكات", tag: "free", desc: "أدوات شبكة من المتصفح: ping وtraceroute وwhois واستعلامات DNS والتحقق من المنافذ." },
  { id: "td9a93b5b0c", name: "Cloudflare Radar", url: "https://radar.cloudflare.com", cat: "الشبكات", tag: "free", desc: "إحصاءات حيّة عن الإنترنت: الانقطاعات والهجمات واتجاهات حركة المرور عالميًا." },
  { id: "t38105c6e99", name: "Downdetector", url: "https://downdetector.com", cat: "الشبكات", tag: "free", desc: "يعرض بلاغات انقطاع الخدمات (واتساب، فيسبوك، البنوك) في الوقت الحقيقي حسب بلدك." },
  { id: "t02e82ffaef", name: "Shodan", url: "https://www.shodan.io", cat: "الشبكات", tag: "free", desc: "محرك بحث للأجهزة المتصلة بالإنترنت: كاميرات وخوادم وراوترات ومنافذها المكشوفة." },
  { id: "t8717dd8793", name: "Censys", url: "https://search.censys.io", cat: "الشبكات", tag: "free", desc: "محرك بحث للشهادات والأجهزة والخدمات المكشوفة على الإنترنت، موجّه للباحثين في الأمن." },
  { id: "td3c6b4d253", name: "SecurityTrails", url: "https://securitytrails.com", cat: "الشبكات", tag: "paid", desc: "سجل تاريخي لبيانات DNS والنطاقات وعناوين IP، مفيد في تحقيقات الانتحال والاحتيال." },
  { id: "t36d9fda170", name: "crt.sh", url: "https://crt.sh", cat: "الشبكات", tag: "free", desc: "يبحث في سجلات شهادات SSL العامة ليكشف النطاقات الفرعية المرتبطة بموقع." },
  { id: "t1886e8b7bd", name: "DNSdumpster", url: "https://dnsdumpster.com", cat: "الشبكات", tag: "free", desc: "يجمع سجلات DNS والنطاقات الفرعية ويرسم خريطة للبنية التحتية للموقع." },
  { id: "t30519371dd", name: "ViewDNS", url: "https://viewdns.info", cat: "الشبكات", tag: "free", desc: "مجموعة أدوات DNS: تاريخ النطاق ومالكه وسجلاته وعكس عنوان IP." },
  { id: "t308ea32aa2", name: "MXToolbox", url: "https://mxtoolbox.com", cat: "الشبكات", tag: "free", desc: "يفحص إعدادات البريد والنطاق: SPF وDKIM وDMARC والقوائم السوداء." },
  { id: "t71f2a62b7d", name: "HackerTarget", url: "https://hackertarget.com", cat: "الشبكات", tag: "free", desc: "أدوات فحص مجانية عبر المتصفح: منافذ مفتوحة واستعلامات DNS وبحث عن ثغرات معروفة." },
  { id: "t8bcc198a5d", name: "Qualys SSL Labs", url: "https://www.ssllabs.com/ssltest/", cat: "الشبكات", tag: "free", desc: "يقيّم إعداد شهادة SSL للموقع من A إلى F ويكشف نقاط الضعف في التشفير." },
  { id: "t027ec54577", name: "Security Headers", url: "https://securityheaders.com", cat: "الشبكات", tag: "free", desc: "يقيّم ترويسات الأمان في موقعك ويعطي درجة ووصايا مرتّبة بالأهمية." },
  { id: "t5f5d67b777", name: "Mozilla Observatory", url: "https://observatory.mozilla.org", cat: "الشبكات", tag: "free", desc: "يفحص إعدادات أمان الموقع العامة ويقترح تحسينات عملية بالترتيب." },
  { id: "t65f3d9f76c", name: "MalwareBazaar", url: "https://bazaar.abuse.ch", cat: "تحليل البرمجيات الخبيثة", tag: "free", desc: "مستودع عيّنات برمجيات خبيثة حديثة مع بصماتها وتصنيفاتها، مفتوح للباحثين." },
  { id: "tda3e059737", name: "ThreatFox", url: "https://threatfox.abuse.ch", cat: "تحليل البرمجيات الخبيثة", tag: "free", desc: "قاعدة مؤشرات اختراق مفتوحة: عناوين ونطاقات تستخدمها عائلات البرمجيات الخبيثة." },
  { id: "tf232c88df8", name: "AlienVault OTX", url: "https://otx.alienvault.com", cat: "تحليل البرمجيات الخبيثة", tag: "free", desc: "مجتمع مفتوح لمؤشرات التهديد، تبحث فيه بعنوان IP أو نطاق أو بصمة ملف." },
  { id: "t415440e415", name: "Triage", url: "https://tria.ge", cat: "تحليل البرمجيات الخبيثة", tag: "free", desc: "صندوق رملي حديث يعرض تقريرًا سلوكيًا مفصّلًا عن الملف المشبوه ونشاطه الشبكي." },
  { id: "t28f9866c09", name: "Ghidra", url: "https://ghidra-sre.org", cat: "تحليل البرمجيات الخبيثة", tag: "oss", desc: "أداة هندسة عكسية من NSA لتفكيك البرامج وفهم منطقها دون كود المصدر." },
  { id: "ta9b8d0e4c3", name: "x64dbg", url: "https://x64dbg.com", cat: "تحليل البرمجيات الخبيثة", tag: "oss", desc: "مصحّح أخطاء ويندوز مفتوح المصدر لتتبّع تنفيذ البرامج المشبوهة خطوة بخطوة." },
  { id: "t9003e7c644", name: "Detect It Easy", url: "https://github.com/horsicq/Detect-It-Easy", cat: "تحليل البرمجيات الخبيثة", tag: "oss", desc: "يكشف نوع الملف ونظام الحماية والتغليف قبل التحليل العميق." },
  { id: "t02fa11820d", name: "PEStudio", url: "https://www.winitor.com", cat: "تحليل البرمجيات الخبيثة", tag: "free", desc: "يفحص ملفات ويندوز التنفيذية ويستخرج مؤشراتها دون تشغيلها على الجهاز." },
  { id: "t6096b80640", name: "Burp Suite", url: "https://portswigger.net/burp", cat: "اختبار الاختراق", tag: "free", desc: "أداة اختبار تطبيقات الويب المعيارية: اعتراض الطلبات والفحص الآلي وتحليل الثغرات." },
  { id: "taa41520ffc", name: "OWASP ZAP", url: "https://www.zaproxy.org", cat: "اختبار الاختراق", tag: "oss", desc: "وكيل فحص أمني مفتوح المصدر لتطبيقات الويب، يناسب المبتدئ والمحترف." },
  { id: "t1ec30b3f23", name: "Nessus", url: "https://www.tenable.com/products/nessus", cat: "اختبار الاختراق", tag: "paid", desc: "ماسح ثغرات مؤسسي يفحص الأجهزة والشبكات ويصنّف الثغرات بدرجة خطورتها." },
  { id: "t46e0f1da4e", name: "Greenbone", url: "https://www.greenbone.net", cat: "اختبار الاختراق", tag: "oss", desc: "منصة فحص ثغرات مفتوحة المصدر للشبكات والخوادم، تُعرف بـ OpenVAS." },
  { id: "t4682f19a4b", name: "Nikto", url: "https://cirt.net/Nikto2", cat: "اختبار الاختراق", tag: "oss", desc: "ماسح سريع لخوادم الويب يكشف الملفات الخطرة والإعدادات القديمة والثغرات المعروفة." },
  { id: "t0a156f3e70", name: "sqlmap", url: "https://sqlmap.org", cat: "اختبار الاختراق", tag: "oss", desc: "أداة آلية لكشف واستغلال ثغرات حقن SQL في المواقع المخوّل لك باختبارها." },
  { id: "t3e7488fe9a", name: "Metasploit", url: "https://www.metasploit.com", cat: "اختبار الاختراق", tag: "oss", desc: "إطار اختبار اختراق يضم استغلالات جاهزة وإدارة جلسات، وله نسخة مجانية." },
  { id: "tdd51ecc495", name: "Kali Linux", url: "https://www.kali.org", cat: "اختبار الاختراق", tag: "oss", desc: "توزيعة لينكس مخصّصة للاختبار الأمني تجمع مئات الأدوات جاهزة للعمل." },
  { id: "t9ddff5d625", name: "Proton Mail", url: "https://proton.me/mail", cat: "الخصوصية", tag: "free", desc: "بريد مشفّر من طرف إلى طرف من بروتون بسويسرا، مع تقويم ودرايف في نفس الحساب." },
  { id: "tf0696cbad8", name: "Tuta", url: "https://tuta.com", cat: "الخصوصية", tag: "free", desc: "بريد مشفّر ألماني سريع يعتمد التشفير الكامل ولا يعتمد على خدمات جوجل." },
  { id: "t1d6daed2e9", name: "Signal", url: "https://signal.org", cat: "الخصوصية", tag: "oss", desc: "مراسلة مشفّرة من طرف إلى طرف مع مكالمات صوتية وفيديو، ولا تجمع بيانات وصفية تقريبًا." },
  { id: "t63b20b2a6a", name: "SimpleLogin", url: "https://simplelogin.io", cat: "الخصوصية", tag: "free", desc: "يولّد عناوين بريد بديلة تحمي بريدك الحقيقي وتكشف من يسرب عنوانك." },
  { id: "tc0df2dc8b4", name: "Mullvad VPN", url: "https://mullvad.net", cat: "الخصوصية", tag: "paid", desc: "شبكة افتراضية خاصة بلا بريد ولا حساب: رقم فقط، وسياسة صريحة بعدم تسجيل النشاط." },
  { id: "t67ecd6d89a", name: "Proton VPN", url: "https://protonvpn.com", cat: "الخصوصية", tag: "free", desc: "شبكة افتراضية خاصة بخطة مجانية محدودة وخطط مدفوعة بسرعة عالية وسياسة لا سجلات." },
  { id: "t54abcf5ab5", name: "Tor Project", url: "https://www.torproject.org", cat: "الخصوصية", tag: "oss", desc: "متصفح يخفي عنوانك عبر شبكة توزيعية، وهو الأقوى للخصوصية وأبطأ في التصفح." },
  { id: "t18664f0133", name: "Brave", url: "https://brave.com", cat: "الخصوصية", tag: "oss", desc: "متصفح يمنع الإعلانات والمتتبعات افتراضيًا، وفيه بحث خاص ومكافآت اختيارية." },
  { id: "ta9da601b57", name: "Firefox", url: "https://www.mozilla.org/firefox/", cat: "الخصوصية", tag: "oss", desc: "متصفح مفتوح المصدر من مؤسسة غير ربحية، مرن في إعدادات الخصوصية والإضافات." },
  { id: "t5953e5c5a7", name: "DuckDuckGo", url: "https://duckduckgo.com", cat: "الخصوصية", tag: "free", desc: "محرك بحث لا يتتبّع استعلاماتك ولا يبني ملفًا عنك، مع تطبيق حماية للهاتف." },
  { id: "tba5d067b68", name: "Startpage", url: "https://www.startpage.com", cat: "الخصوصية", tag: "free", desc: "يعرض نتائج جوجل دون تسجيل استعلاماتك أو عنوانك، مع وكيل تصفح للصفحات." },
  { id: "t7b9975b90c", name: "Privacy Guides", url: "https://www.privacyguides.org", cat: "الخصوصية", tag: "free", desc: "مرجع مستقل يراجع الأدوات ويوصي بالموثوق لحماية الخصوصية، وفيه ترجمة عربية." },
  { id: "tf812833a50", name: "JustDeleteMe", url: "https://justdeleteme.xyz", cat: "الخصوصية", tag: "free", desc: "دليل مباشر لروابط حذف حسابك من مئات الخدمات وتقييم سهولة الحذف." },
  { id: "tb7beb80128", name: "Privacy Badger", url: "https://privacybadger.org", cat: "الخصوصية", tag: "oss", desc: "إضافة من مؤسسة EFF تمنع المتتبعات التي تتابعك عبر المواقع تلقائيًا." },
  { id: "tf4250aee72", name: "uBlock Origin", url: "https://ublockorigin.com", cat: "الخصوصية", tag: "oss", desc: "مانع إعلانات ومتتبعات خفيف وفعّال يعمل على المتصفحات الرئيسية." },
  { id: "tecbdcde7a8", name: "ExifTool", url: "https://exiftool.org", cat: "الخصوصية", tag: "oss", desc: "يقرأ ويحذف البيانات الوصفية من الصور (الموقع والجهاز والوقت) قبل نشرها." },
  { id: "t1e91e357aa", name: "OnionShare", url: "https://onionshare.org", cat: "الخصوصية", tag: "oss", desc: "مشاركة ملفات ودردشة واستضافة موقع مؤقت عبر شبكة Tor دون خادم أو حساب." },
  { id: "td578213f0a", name: "Google Family Link", url: "https://families.google.com/familylink/", cat: "حماية الأطفال", tag: "free", desc: "يربط حساب طفلك بحسابك لتحديد وقت الشاشة والموافقة على التطبيقات ومعرفة موقعه." },
  { id: "td87865653a", name: "Microsoft Family Safety", url: "https://account.microsoft.com/family", cat: "حماية الأطفال", tag: "free", desc: "وقت شاشة وتصفية محتوى وتقارير نشاط لأجهزة ويندوز وإكس بوكس وأندرويد." },
  { id: "tf525d988d9", name: "Qustodio", url: "https://www.qustodio.com", cat: "حماية الأطفال", tag: "paid", desc: "مراقبة شاملة للأبناء: تصفية وحدود زمنية وتتبّع موقع وتنبيهات على السلوك." },
  { id: "t1e045c9c49", name: "Net Nanny", url: "https://www.netnanny.com", cat: "حماية الأطفال", tag: "paid", desc: "تصفية محتوى بالذكاء الاصطناعي وتحكّم في التطبيقات مع تقارير واضحة للأهل." },
  { id: "tbe0ba70a5e", name: "Bark", url: "https://www.bark.us", cat: "حماية الأطفال", tag: "paid", desc: "يراقب الرسائل والتطبيقات وينبّه الأهل عند مخاطر مثل التنمّر أو التحرّش دون قراءة كل شيء." },
  { id: "t3be8cf6b66", name: "Internet Matters", url: "https://www.internetmatters.org", cat: "حماية الأطفال", tag: "free", desc: "إرشادات عملية للأهل حسب عمر الطفل ونوع الجهاز، بخطط إعداد خطوة بخطوة." },
  { id: "tcdaf2ddda5", name: "Common Sense Media", url: "https://www.commonsensemedia.org", cat: "حماية الأطفال", tag: "free", desc: "تقييمات للألعاب والتطبيقات والأفلام حسب العمر والمحتوى، مع نصائح أسرية." },
  { id: "td19992094a", name: "NCMEC Cybertipline", url: "https://report.cybertip.org", cat: "حماية الأطفال", tag: "free", desc: "قناة الإبلاغ الرسمية عن استغلال الأطفال على الإنترنت، من المركز الوطني الأمريكي." },
  { id: "t1f20c5ee78", name: "TryHackMe", url: "https://tryhackme.com", cat: "التعلّم والأخبار", tag: "free", desc: "مسارات تعليمية تفاعلية في الأمن السيبراني بغرف عملية تبدأ من الصفر." },
  { id: "t6128ebaccd", name: "Hack The Box", url: "https://www.hackthebox.com", cat: "التعلّم والأخبار", tag: "free", desc: "منصة تحديات واختبارات اختراق واقعية مع أكاديمية ومسارات وظيفية." },
  { id: "ta5fd83d13a", name: "PortSwigger Academy", url: "https://portswigger.net/web-security", cat: "التعلّم والأخبار", tag: "free", desc: "أكاديمية مجانية لتعلّم ثغرات الويب بتجارب عملية داخل المتصفح." },
  { id: "tbe578474bb", name: "OWASP Top 10", url: "https://owasp.org/Top10/", cat: "التعلّم والأخبار", tag: "free", desc: "القائمة المرجعية لأخطر عشر ثغرات في تطبيقات الويب، بأمثلة وطرق حماية." },
  { id: "t9d033f511b", name: "OverTheWire", url: "https://overthewire.org", cat: "التعلّم والأخبار", tag: "free", desc: "ألعاب حرب (wargames) لتعلّم لينكس والأمن عبر تحديات متدرجة الصعوبة." },
  { id: "tc7c5e796e4", name: "CyberDefenders", url: "https://cyberdefenders.org", cat: "التعلّم والأخبار", tag: "free", desc: "تدريبات تحليل جنائي ودفاع رقمي بسيناريوهات حقيقية مجانية." },
  { id: "t116c42290a", name: "LetsDefend", url: "https://letsdefend.io", cat: "التعلّم والأخبار", tag: "free", desc: "محاكاة عمل مركز عمليات أمنية مع تنبيهات وقضايا تحتاج تحقيقًا وحلًا." },
  { id: "t6240cadd1f", name: "picoCTF", url: "https://picoctf.org", cat: "التعلّم والأخبار", tag: "free", desc: "مسابقة ومسارات تمهيدية مجانية لتعلّم الأمن بالممارسة، من جامعة كارنيجي ميلون." },
  { id: "t2f8a87276d", name: "CISA", url: "https://www.cisa.gov", cat: "التعلّم والأخبار", tag: "free", desc: "وكالة الأمن السيبراني الأمريكية: تحذيرات وإرشادات وأدوات فحص مجانية." },
  { id: "t6b5e53f4a0", name: "Stay Safe Online", url: "https://staysafeonline.org", cat: "التعلّم والأخبار", tag: "free", desc: "مصادر توعية للمستخدم والأسرة والشركات الصغيرة بأسلوب مبسّط وقابل للتطبيق." },
  { id: "t562a1f0e8b", name: "Krebs on Security", url: "https://krebsonsecurity.com", cat: "التعلّم والأخبار", tag: "free", desc: "مدونة برايان كريبس: تحقيقات معمّقة في الاختراقات والاحتيال اليومي." },
  { id: "tc25ba8b917", name: "BleepingComputer", url: "https://www.bleepingcomputer.com", cat: "التعلّم والأخبار", tag: "free", desc: "أخبار الأمن والبرمجيات الخبيثة مع أدوات إزالة وشرح للثغرات الجديدة." },
  { id: "t97ee16e199", name: "The Hacker News", url: "https://thehackernews.com", cat: "التعلّم والأخبار", tag: "free", desc: "تغطية سريعة للثغرات والاختراقات والتحذيرات العاجلة يوميًا." },
  { id: "t34a4e162db", name: "SANS ISC", url: "https://isc.sans.edu", cat: "التعلّم والأخبار", tag: "free", desc: "مركز عمليات الإنترنت من SANS: حالة التهديدات الحالية وتحليلات يومية." },
  { id: "t976b79c5d0", name: "Parrot OS", url: "https://parrotsec.org", cat: "التعلّم والأخبار", tag: "oss", desc: "توزيعة لينكس للأمن والخصوصية بديل أخف لكالي، فيها أدوات تحليل وحماية جاهزة." },
  { id: "tfbe005f35c", name: "Google Security Checkup", url: "https://myaccount.google.com/security-checkup", cat: "حماية الحسابات", tag: "free", desc: "فحص شامل لحساب جوجل: الأجهزة وطرق الاسترداد والأذونات والتنبيهات الأمنية." },
  { id: "t0506344930", name: "Microsoft Account Security", url: "https://account.microsoft.com/security", cat: "حماية الحسابات", tag: "free", desc: "إدارة أمان حساب مايكروسوفت: المصادقة والأجهزة وسجل النشاط المشبوه." }
];

/** ====== الواجهة ====== */
function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('الكبسولة الرقمية | د. محمد محسن رمضان')
    .setFaviconUrl('https://ssl.gstatic.com/docs/spreadsheets/forms/favicon_jfk2.png')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** ====== الإعداد الأولي ====== */
function setup() {
  var props = PropertiesService.getScriptProperties();
  var ss = null;
  var id = props.getProperty(PROP_SHEET_ID);
  if (id) {
    try { ss = SpreadsheetApp.openById(id); } catch (err) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create('الكبسولة الرقمية — قاعدة البيانات');
    props.setProperty(PROP_SHEET_ID, ss.getId());
  }

  var ai = ensureSheet_(ss, SHEET_AI, HEADERS_AI);
  var sec = ensureSheet_(ss, SHEET_SEC, HEADERS_AI);
  var vou = ensureSheet_(ss, SHEET_VOUCHERS, HEADERS_VOUCHERS);

  writeTools_(ai, AI_TOOLS);
  writeTools_(sec, SEC_TOOLS);
  seedVouchers_(vou);
  purgeExpiredSessions_();

  var demo = findVoucherRow_(vou, 'KAPS-2026-DEMO');
  var message = 'تم الإعداد. رقم الشيت: ' + ss.getId() +
    ' | أدوات الذكاء الاصطناعي: ' + AI_TOOLS.length +
    ' | أدوات الأمن: ' + SEC_TOOLS.length +
    ' | كود الفاوتشر التجريبي: KAPS-2026-DEMO' +
    (demo ? '' : ' (لم يُنشأ: الكود موجود بالفعل أو تعذّر إنشاؤه)');
  Logger.log(message);
  return message;
}

function ensureSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) { sheet = ss.insertSheet(name); }
  var first = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
  var isEmpty = first.join('') === '';
  if (isEmpty) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function writeTools_(sheet, tools) {
  if (!tools || !tools.length) return;
  var rows = tools.map(function (t) {
    return [t.id || '', t.name, t.url, t.desc, t.cat, t.tag, true];
  });
  sheet.getRange(2, 1, rows.length, HEADERS_AI.length).setValues(rows);
  sheet.autoResizeColumns(1, HEADERS_AI.length);
}

function seedVouchers_(sheet) {
  var existing = sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 1), 1).getValues();
  var hasAny = false;
  for (var i = 0; i < existing.length; i++) {
    if (String(existing[i][0]).trim() !== '') { hasAny = true; break; }
  }
  if (hasAny) return;

  var expiry = new Date();
  expiry.setFullYear(expiry.getFullYear() + 1);
  var ownerExpiry = new Date();
  ownerExpiry.setFullYear(ownerExpiry.getFullYear() + 5);
  var rows = [
    ['DR.MOHAMMED', true, ownerExpiry, 0, 0, 'كود صاحب الموقع — بلا حد للاستخدام'],
    ['KAPS-2026-DEMO', true, expiry, 100, 0, 'كود تجريبي للاختبار — احذفه أو أوقفه بعد النشر'],
    [randomCode_(), true, expiry, 25, 0, 'كود عميل'],
    [randomCode_(), true, expiry, 25, 0, 'كود عميل'],
    [randomCode_(), true, expiry, 25, 0, 'كود عميل'],
    [randomCode_(), false, expiry, 25, 0, 'كود موقوف (مثال)']
  ];
  sheet.getRange(2, 1, rows.length, HEADERS_VOUCHERS.length).setValues(rows);
}

function randomCode_() {
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var out = '';
  for (var i = 0; i < 12; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
    if (i === 3 || i === 7) out += '-';
  }
  return out;
}

/** ====== التحقق من الفاوتشر ====== */
function checkVoucher(code) {
  var cache = CacheService.getScriptCache();
  var clean = normalizeCode_(code);

  if (!clean) {
    return { ok: false, message: 'أدخل كود الفاوتشر أولًا.' };
  }
  // عند تجاوز العتبة العامة نُبطئ الطلبات بدل منع الجميع (حماية من حرمان الخدمة)
  if (isLocked_(cache)) {
    Utilities.sleep(GLOBAL_DELAY_MS);
  }
  if (attemptsForCode_(cache, clean) >= MAX_ATTEMPTS_PER_CODE) {
    return { ok: false, message: 'تجاوزت عدد المحاولات لهذا الكود. راجع مزوّد الكود أو انتظر عشر دقائق.' };
  }

  var sheet;
  try {
    sheet = getSheet_(SHEET_VOUCHERS);
  } catch (err) {
    return { ok: false, message: 'قاعدة البيانات غير مهيّأة. نفّذ الدالة setup() أولًا.' };
  }

  var found = findVoucherRow_(sheet, clean);
  if (!found) {
    registerFailure_(cache, clean);
    Utilities.sleep(FAIL_DELAY_MS);
    return { ok: false, message: 'كود الفاوتشر غير صحيح. تحقق من الحروف والأرقام.' };
  }

  var row = found.row;
  var active = row[1];
  var expiry = row[2];
  var maxUses = Number(row[3] || 0);
  var used = Number(row[4] || 0);

  var isActive = (active === true || String(active).toUpperCase() === 'TRUE' ||
                  String(active).trim() === 'نعم' || Number(active) === 1);
  if (!isActive) {
    registerFailure_(cache, clean);
    return { ok: false, message: 'هذا الكود موقوف حاليًا. تواصل مع مزوّد الكود.' };
  }
  if (expiry instanceof Date && expiry.getTime() < new Date().setHours(0, 0, 0, 0)) {
    registerFailure_(cache, clean);
    return { ok: false, message: 'انتهت صلاحية هذا الكود. تواصل مع مزوّد الكود لتجديده.' };
  }
  if (maxUses > 0 && used >= maxUses) {
    registerFailure_(cache, clean);
    return { ok: false, message: 'استُهلك عدد مرات استخدام هذا الكود.' };
  }

  // نجاح: تحديث عدد الاستخدامات وإنشاء جلسة قصيرة العمر
  try {
    sheet.getRange(found.index + 1, 5).setValue(used + 1);
  } catch (err) { /* لا يوقف الدخول */ }

  clearFailures_(cache, clean);
  var sid = createSession_(clean);
  return {
    ok: true,
    sid: sid,
    message: 'تم التحقق.',
    expiresAt: Date.now() + SESSION_TTL_SECONDS * 1000
  };
}

function normalizeCode_(code) {
  return String(code == null ? '' : code)
    .replace(/[\s\u200f\u200e]/g, '')
    .toUpperCase();
}

function findVoucherRow_(sheet, code) {
  var last = sheet.getLastRow();
  if (last < 2) return null;
  var values = sheet.getRange(2, 1, last - 1, HEADERS_VOUCHERS.length).getValues();
  for (var i = 0; i < values.length; i++) {
    if (normalizeCode_(values[i][0]) === code) {
      return { row: values[i], index: i + 1 };
    }
  }
  return null;
}

/** ====== حماية من التخمين ====== */
function isLocked_(cache) {
  var n = Number(cache.get('kap_fail_global') || 0);
  return n >= MAX_FAILED_ATTEMPTS;
}

function registerFailure_(cache, code) {
  var g = Number(cache.get('kap_fail_global') || 0) + 1;
  cache.put('kap_fail_global', String(g), LOCK_WINDOW_SECONDS);
  var key = 'kap_try_' + hashKey_(code);
  var c = Number(cache.get(key) || 0) + 1;
  cache.put(key, String(c), LOCK_WINDOW_SECONDS);
}

function attemptsForCode_(cache, code) {
  return Number(cache.get('kap_try_' + hashKey_(code)) || 0);
}

function clearFailures_(cache, code) {
  // العداد العام لا يُصفَّر بنجاح واحد حتى لا يستخدمه المهاجم لإعادة تعيين الحماية
  cache.remove('kap_try_' + hashKey_(code));
}

function hashKey_(text) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text), Utilities.Charset.UTF_8);
  var out = '';
  for (var i = 0; i < 8; i++) {
    var b = (raw[i] + 256) % 256;
    out += ('0' + b.toString(16)).slice(-2);
  }
  return out;
}

/** ====== الجلسات ====== */
function createSession_(code) {
  var sid = 's' + Utilities.getUuid().replace(/-/g, '') + Date.now().toString(36);
  var rec = JSON.stringify({ code: code, exp: Date.now() + SESSION_TTL_SECONDS * 1000 });
  CacheService.getScriptCache().put('sess_' + sid, rec, SESSION_TTL_SECONDS);
  PropertiesService.getScriptProperties().setProperty('sess_' + sid, rec);
  return sid;
}

function readSession_(sid) {
  if (!sid) return null;
  var key = 'sess_' + sid;
  var raw = CacheService.getScriptCache().get(key);
  if (!raw) raw = PropertiesService.getScriptProperties().getProperty(key);
  if (!raw) return null;
  var rec;
  try { rec = JSON.parse(raw); } catch (err) { return null; }
  if (!rec || !rec.exp || rec.exp < Date.now()) {
    CacheService.getScriptCache().remove(key);
    PropertiesService.getScriptProperties().deleteProperty(key);
    return null;
  }
  return rec;
}

function purgeExpiredSessions_() {
  var props = PropertiesService.getScriptProperties();
  var all = props.getProperties();
  var now = Date.now();
  var removed = 0;
  for (var key in all) {
    if (key.indexOf('sess_') !== 0) continue;
    var rec = null;
    try { rec = JSON.parse(all[key]); } catch (err) { rec = null; }
    if (!rec || !rec.exp || rec.exp < now) {
      props.deleteProperty(key);
      removed++;
    }
  }
  return removed;
}

function validateSession(sid) {
  var rec = readSession_(sid);
  if (!rec) {
    return { ok: false, message: 'انتهت الجلسة أو أنها غير صالحة. أعد إدخال كود الفاوتشر.' };
  }
  return { ok: true, code: rec.code, expiresAt: rec.exp };
}

function destroySession(sid) {
  if (!sid) return { ok: true };
  var key = 'sess_' + sid;
  CacheService.getScriptCache().remove(key);
  PropertiesService.getScriptProperties().deleteProperty(key);
  return { ok: true };
}

/** ====== البيانات (لا تُرسل إلا بجلسة صالحة) ====== */
function getAllData(sid) {
  var check = validateSession(sid);
  if (!check.ok) return { ok: false, message: check.message };

  var ai, sec;
  try {
    ai = readTools_(getSheet_(SHEET_AI));
    sec = readTools_(getSheet_(SHEET_SEC));
  } catch (err) {
    return { ok: false, message: 'تعذّر قراءة قاعدة البيانات. تأكد من تشغيل setup().' };
  }

  return {
    ok: true,
    ai: ai,
    cyber: sec,
    generatedAt: new Date().toISOString(),
    expiresAt: check.expiresAt
  };
}

function getSheet_(name) {
  var id = PropertiesService.getScriptProperties().getProperty(PROP_SHEET_ID);
  if (!id) throw new Error('SHEET_ID_MISSING');
  var ss = SpreadsheetApp.openById(id);
  var sheet = ss.getSheetByName(name);
  if (!sheet) throw new Error('SHEET_MISSING:' + name);
  return sheet;
}

function readTools_(sheet) {
  var last = sheet.getLastRow();
  if (last < 2) return [];
  var values = sheet.getRange(1, 1, last, HEADERS_AI.length).getValues();
  var head = values[0].map(function (h) { return String(h).trim(); });
  function col(name, fallback) {
    var i = head.indexOf(name);
    return i === -1 ? fallback : i;
  }
  var cId = col('المعرف', 0), cName = col('الاسم', 1), cUrl = col('الرابط', 2),
      cDesc = col('الوصف', 3), cCat = col('التصنيف', 4), cTag = col('الوسم', 5),
      cActive = col('مفعّل', 6);

  var out = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var name = String(row[cName] || '').trim();
    var url = String(row[cUrl] || '').trim();
    if (!name || !url) continue;
    var active = row[cActive];
    var isActive = (active === true || String(active).toUpperCase() === 'TRUE' ||
                    String(active).trim() === 'نعم' || Number(active) === 1 ||
                    String(active).trim() === '');
    if (!isActive) continue;
    var cat = String(row[cCat] || '').trim();
    out.push({
      id: String(row[cId] || '').trim() || ('t' + hashKey_(url)),
      name: name,
      url: url,
      desc: String(row[cDesc] || '').trim(),
      cat: cat,
      tag: normalizeTag_(row[cTag]),
      icon: ICONS[cat] || '🔗'
    });
  }
  return out;
}

function normalizeTag_(tag) {
  var t = String(tag == null ? '' : tag).trim().toLowerCase();
  if (t === 'paid' || t === 'مدفوع') return 'paid';
  if (t === 'oss' || t === 'open source' || t === 'مفتوح المصدر') return 'oss';
  return 'free';
}

/** ====== أدوات مساعدة للتشخيص ====== */
function testGetAllData() {
  var res = checkVoucher('KAPS-2026-DEMO');
  if (!res.ok) { Logger.log('فشل التحقق: ' + res.message); return res; }
  var data = getAllData(res.sid);
  Logger.log('أدوات AI: ' + data.ai.length + ' | أدوات الأمن: ' + data.cyber.length);
  return { ai: data.ai.length, cyber: data.cyber.length, session: res.sid };
}

function getSheetUrl() {
  var id = PropertiesService.getScriptProperties().getProperty(PROP_SHEET_ID);
  if (!id) return 'لم يتم الإعداد بعد. نفّذ setup().';
  return 'https://docs.google.com/spreadsheets/d/' + id + '/edit';
}
