/* AMAS 亚洲宣教神学院官网 — 主脚本（四语言词典 + 交互）。词典维护规则见 README */

/* =========================================================================
   站点配置 —— 上线前主要改这里
   ========================================================================= */
const CONFIG = {
  /* 表单提交地址。
     留空("")= 演示模式：申请与咨询只存在访客自己的浏览器 localStorage 里，
     学校收不到任何资料。正式上线前必须填。
     可直接用接受 JSON POST 的托管服务，例如 Formspree：
       formEndpoint: "https://formspree.io/f/xxxxxxxx"
     也可以填自建后端的 API 地址。 */
  formEndpoint: "https://formsubmit.co/ajax/amasthai2026@gmail.com",

  /* 请求头。自建后端若需要鉴权，在这里加 Authorization 等字段。 */
  formHeaders: { "Content-Type": "application/json", "Accept": "application/json" },

  /* 介绍视频地址。留空则弹窗继续显示占位说明。
     支持 YouTube / Vimeo 的 embed 链接，或以 .mp4 结尾的直链。
       videoUrl: "https://www.youtube.com/embed/XXXXXXXXXXX"  */
  /* 配套 App（仓库 enoslee0701-dev/AMAS-Seminary）。填入正式地址后，数字校园版块自动出现入口按钮 */
  /* 配套 App。地址保持为空 = 未上线；结构预留 deep link / 来源 / 评估 / 画像参数扩展 */
  app: {
    repo: "https://github.com/enoslee0701-dev/AMAS-Seminary",
    web: "", ios: "", android: "",
    deepLink: "",                       // 例：amas://profile 或 https://app.amasthai.com
    params: { source: "website-discover", assessment: "discover-quick-v1", profile: "" }
  },
  videoUrl: "",

  /* 真实的下载文件地址。留空则沿用演示用的占位 .txt。
     单文件部署时也可以直接塞 data:application/pdf;base64,... （会显著增大文件体积）。 */
  resources: {
    "student-handbook": { zh:"assets/files/AMAS-student-handbook.pdf", en:"assets/files/AMAS-student-handbook-en.pdf", ko:"assets/files/AMAS-student-handbook-ko.pdf", th:"assets/files/AMAS-student-handbook-th.pdf" },
    "curriculum": { zh:"assets/files/AMAS-BTh-curriculum.pdf", en:"assets/files/AMAS-BTh-curriculum-en.pdf", ko:"assets/files/AMAS-BTh-curriculum-ko.pdf", th:"assets/files/AMAS-BTh-curriculum-th.pdf" }
  },

  /* 入学申请表：中文是总校统一的 PDF 原表（Enos 2026-12-04），其他语言仍是 Word 译本 */
  applicationForm: { zh:"assets/files/AMAS-application-form.pdf", en:"assets/files/AMAS-application-form-en.docx", ko:"assets/files/AMAS-application-form-ko.docx", th:"assets/files/AMAS-application-form-th.docx" },

  /* 联系方式：填了才会显示在「联系我们」里，留空的不会出现空行。 */
  contact: {
    email:   "amasthai2026@gmail.com",
    line:    "enoslee0701",
    wechat:  "L52586222",
    phone:   "+66 093 623 0780",      // 泰国
    phoneCN: "+86 187 1445 4664"      // 中国
  },

  /* AI 客服（可选）。留空 = 只用内置知识库应答（零依赖，够用）。
     想接真实大模型：自建一个代理接口，接受 POST {messages:[{role,content}...]}，
     返回 {reply:"..."}，把地址填在这里（务必在代理侧保管 API Key，不要放前端）。
     接口报错时会自动回退到内置知识库。 */
  ai: {
    endpoint: "",
    headers: { "Content-Type": "application/json" }
  }
};

/* ========================================================================= */

const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const escapeHTML = s => String(s).replace(/[&<>"']/g, c => (
  { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]
));

/* ===== 白日 / 夜晚主题 =====
   初始值已由 <head> 里的内联脚本设定，这里只负责后续切换，
   避免在页面加载时把「跟随系统」误写成固定偏好。 */
const themeToggle = $("#themeToggle");
let currentTheme = document.documentElement.dataset.theme === "night" ? "night" : "day";

function applyTheme(theme, { persist = true, announce = false } = {}){
  currentTheme = theme;
  document.documentElement.dataset.theme = theme;
  if(persist){ try{ localStorage.setItem("amas-theme", theme); }catch(e){} }
  if(themeToggle){
    const isNight = theme === "night";
    themeToggle.setAttribute("aria-pressed", isNight ? "true" : "false");
    themeToggle.setAttribute("aria-label", t(isNight ? "a11y.themeToDay" : "a11y.themeToNight"));
    themeToggle.title = t(isNight ? "a11y.themeDay" : "a11y.themeNight");
  }
  if(announce) toast(t(theme === "night" ? "toast.themeNight" : "toast.themeDay"));
}
themeToggle?.addEventListener("click", () =>
  applyTheme(currentTheme === "night" ? "day" : "night", { announce: true })
);

// 访客没手动选过主题时，跟随系统切换
try{
  if(!localStorage.getItem("amas-theme")){
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", e =>
      applyTheme(e.matches ? "night" : "day", { persist: false })
    );
  }
}catch(e){}


/* ===== 多语言 ===== */
const i18n = {
 zh: {
  /* 学士班 B.Th 课程（2026-11-27 Enos：按 mdiv课程设置.docx 统一；数据源 scripts/data/bth-curriculum.json） */
  "bthCourse.0.title":"新信徒事工","bthCourse.0.body":"以系统方式陪伴初信者扎根信仰、融入教会。","bthCourse.1.title":"新信徒教育教材","bthCourse.1.body":"编写与使用初信栽培教材的实务。","bthCourse.2.title":"礼拜学","bthCourse.2.body":"认识崇拜的圣经意义与礼拜程序的安排。","bthCourse.3.title":"神的话语医治","bthCourse.3.body":"学习以神的话语宣告、代祷并牧养病痛中的人。","bthCourse.4.title":"平信徒养育（确信）","bthCourse.4.body":"建立救恩确据，活出稳固而有盼望的信仰根基。","bthCourse.5.title":"平信徒养育（门徒）","bthCourse.5.body":"以门徒的身份跟随基督，建立稳定的生命节奏。","bthCourse.6.title":"讲道学","bthCourse.6.body":"从释经到信息构成，学习忠实清晰的讲道。","bthCourse.7.title":"传道","bthCourse.7.body":"掌握传福音的信息、方法与陪谈跟进之道。","bthCourse.8.title":"小组","bthCourse.8.body":"建立、带领与倍增健康的小组群体。","bthCourse.9.title":"圣经综合概观","bthCourse.9.body":"纵览全本圣经的结构、脉络与救赎主线。","bthCourse.10.title":"罗马书","bthCourse.10.body":"系统研读因信称义的福音大纲与新生命之道。","bthCourse.11.title":"系统神学 1","bthCourse.11.body":"系统神学第一部分：建立整全的教义框架，打好信仰根基。","bthCourse.12.title":"1 日内在医治","bthCourse.12.body":"一日密集课程：在真理与圣灵里认识并经历内在医治。","bthCourse.13.title":"使徒行传","bthCourse.13.body":"跟随初代教会的脚踪，看福音从耶路撒冷直到地极。","bthCourse.14.title":"讲道实习 1","bthCourse.14.body":"在实际讲台操练中打磨讲道能力。","bthCourse.15.title":"系统神学 2","bthCourse.15.body":"系统神学第二部分：在第一部分的基础上深入主要教义。","bthCourse.16.title":"马太福音","bthCourse.16.body":"研读天国的信息，认识君王基督与门徒之道。","bthCourse.17.title":"以色列的文化","bthCourse.17.body":"认识圣经背景中的以色列历史与文化。","bthCourse.18.title":"希腊文","bthCourse.18.body":"学习新约希腊文基础，直读原文经文。","bthCourse.19.title":"约翰福音","bthCourse.19.body":"认识耶稣的身份与工作，因信祂的名得生命。","bthCourse.20.title":"世界教会史","bthCourse.20.body":"纵览两千年教会的历程与属灵传承。","bthCourse.21.title":"带领赞美的方法","bthCourse.21.body":"学习带领会众敬拜赞美的原则与技巧。","bthCourse.22.title":"哥林多前书","bthCourse.22.body":"围绕教会秩序、十字架神学与群体建造研读书信。","bthCourse.23.title":"讲道实习 2","bthCourse.23.body":"在讲道实习 1 的基础上继续讲台操练，打磨讲道能力。","bthCourse.24.title":"内在医治","bthCourse.24.body":"在真理与圣灵里经历内心创伤的医治与释放。","bthCourse.25.title":"希伯来书","bthCourse.25.body":"仰望更美的大祭司基督，持定所承认的指望。","bthCourse.26.title":"牧会相谈","bthCourse.26.body":"学习倾听、辅导与属灵陪伴的基本功。","bthCourse.27.title":"中国教会史","bthCourse.27.body":"回顾福音入华与中国教会的成长之路。","bthCourse.28.title":"以弗所书","bthCourse.28.body":"认识教会作为基督身体的奥秘与在基督里的新生活。","bthCourse.29.title":"教会运营","bthCourse.29.body":"从治理、同工配搭到事工规划的教会运营实务。","bthCourse.30.title":"系统神学 3","bthCourse.30.body":"系统神学第三部分：完成主要教义的系统学习，并应用于事奉。","bthCourse.31.title":"希伯来语基础","bthCourse.31.body":"掌握旧约希伯来文的入门要素。","bthCourse.32.title":"人工智能与教牧实践","bthCourse.32.body":"善用 AI 工具辅助讲章预备、牧养与事工管理。","bthCourse.33.title":"启示录","bthCourse.33.body":"从启示文学认识终末盼望与教会的得胜。","bthCourse.34.title":"属灵争战","bthCourse.34.body":"认识属灵争战的圣经原则，穿戴神所赐的全副军装。","bthCourse.35.title":"创世记","bthCourse.35.body":"从起初认识创造、堕落与救赎的开端。","bthCourse.36.title":"利未记","bthCourse.36.body":"认识圣洁的神、献祭与赎罪，以及蒙召过圣洁的生活。","bthCourse.37.title":"基督教伦理","bthCourse.37.body":"以圣经原则回应当代伦理议题。","bthCourse.38.title":"儿童教育","bthCourse.38.body":"儿童信仰教育的理念与实务。","bthCourse.39.title":"宗教比较","bthCourse.39.body":"认识主要宗教，持定福音的独特。","bthCourse.40.title":"对伊斯兰的理解","bthCourse.40.body":"认识伊斯兰信仰与向穆斯林传福音。","bthCourse.41.title":"三人教会","bthCourse.41.body":"以三人为单位彼此牧养、建立门徒的小型教会模式。","bthCourse.42.title":"圣经地理","bthCourse.42.body":"借地理场景读懂圣经叙事。","bthCourse.43.title":"世界观理解","bthCourse.43.body":"辨析各样世界观，建立圣经的眼光。","bthCourse.44.title":"牧会成功与失败事例","bthCourse.44.body":"从真实的牧会案例中学习成功的经验与失败的教训。","bthCourse.45.title":"领导力（Leadership）","bthCourse.45.body":"属灵领袖的品格、异象与带领团队的能力。","bthCourse.46.title":"中国的异端","bthCourse.46.body":"辨识异端邪说，持守纯正信仰。","bthCourse.47.title":"能力祷告","bthCourse.47.body":"学习凭信心、倚靠圣灵大能的祷告与代祷。","courses.cat.practical":"实践神学","courses.cat.biblical":"圣经神学","courses.cat.systematic":"系统神学","courses.cat.historical":"历史神学","courses.cat.language":"语言","courses.cat.other":"其他","courses.kind.required":"必修","courses.kind.elective":"选修","training.5":"讲道作成训练（100 篇 / 600 页以上） · 3 学分","training.6":"祷告训练（每天 1 小时，100 天 1 学分） · 1–3 学分","training.7":"传道训练（传道 5 人 1 学分） · 1–3 学分","training.8":"Q.T 训练（100 天 1 学分） · 1–3 学分","training.9":"晨祷训练（100 天 1 学分） · 1–3 学分","training.10":"开辟教会训练 · 3 学分",
  "chat.open":"打开在线咨询","chat.title":"招生咨询助手","chat.subtitle":"即时解答 · 可留言给招生同工","chat.placeholder":"输入问题…","chat.send":"发送","chat.note":"自动应答基于本站信息；留言将转交招生同工回复。",
  "chat.greeting":"平安！我是亚洲宣教神学院（AMAS）招生咨询助手，可以回答报名、学费、课程等问题；也可以直接给招生同工留言。想了解什么？","chat.timeout":"这次没等到回应，可能是网络较慢。你的问题已经放回输入框，可以再试一次；也可以直接留言给招生同工。","chat.retry":"重试","chat.fallback":"这个问题我暂时没有确切答案，建议留言给招生同工，他们会尽快回复你。",
  "chat.chips.apply":"如何报名？","chat.chips.tuition":"学费多少？","chat.chips.courses":"有哪些课程？","chat.chips.mode":"怎么上课？","chat.chips.leave":"给招生老师留言",
  "chat.chips.human":"人工客服","chat.human.intro":"好的，你可以通过以下方式直接联系招生同工（一般当天回复）：","chat.human.wechat":"微信 {id} · 点击复制","chat.human.line":"Line {id} · 点击复制","chat.human.note":"添加好友时请注明「AMAS 咨询」。如果暂时联系不上，也可以在这里留言，同工会主动联系你。",
  "chat.kb.apply":"点击「申请入学」填写在线申请（约 3 分钟），提交后招生同工会主动联系你说明后续步骤；也可以在资源中心下载总校统一的入学申请表（PDF）。",
  "chat.kb.tuition":"学费采用按科修读、按科缴费的方式，具体金额请亲自向招生同工咨询；经济上有困难的学员可说明情况，申请学费减免、分期或其他学习支持。","chat.kb.tuitionBtn":"查看学费与支持",
  "chat.kb.courses":"神学学士 B.Th 课程：必修 35 门（96 学分），涵盖实践神学、圣经神学、系统神学、历史神学与语言；另有选修 13 门、实践训练 11 项（由学校检查认定）。学分制、按科修读，毕业 100 学分。硕士与博士课程方案暂不对外公布，如需了解请联系招生同工。","chat.kb.coursesBtn":"浏览课程",
  "chat.kb.programs":"学位课程采用学分制、按科修读：神学学士（B.Th，毕业 100 学分）、教牧学研究硕士（G.Dip）、道学硕士（M.Div）与教牧学博士（D.Min）。2026 届 B.Th 已于 10 月开课，现阶段仍在招生。硕士与博士的学分方案暂不公布；证书与装备课程暂不开放报名，如有需要请直接联系招生同工。","chat.kb.programsBtn":"查看培养项目",
  "chat.kb.mode":"线上 + 线下灵活学习：线上课程为主，鼓励参与清迈线下门训与实践。2026 届 B.Th 已于 2026 年 10 月开课，现阶段仍可报名。",
  "chat.kb.contact":"可以通过以下方式联系我们：","chat.kb.contactEmpty":"联系方式即将公布；现在可以直接在这里留言，或用页面底部的咨询表单，招生同工会主动联系你。",
  "chat.kb.location":"学院教学中心位于泰国清迈（Chiang Mai, Thailand），同时提供线上学习。",
  "chat.kb.video":"我们准备了学院介绍视频，可以点击观看。",
  "chat.leave.askName":"好的，我来帮你转达。请问怎么称呼你？","chat.leave.askContact":"留下你的联系方式（微信 / 邮箱 / 电话均可）：","chat.leave.askContent":"想对招生同工说什么？请输入留言内容：",
  "chat.leave.done":"留言已送出，招生同工会尽快回复你。还有其他问题吗？","chat.leave.doneDemo":"留言已保存（当前为演示模式，正式上线后将直达招生同工）。还有其他问题吗？","chat.leave.fail":"抱歉，服务器拒绝了这条留言，没有送出。可以直接重发，内容都还在。","chat.leave.unsure":"没能拿到服务器的回应，无法确认这条留言是否已送到。内容都还在，可以重发；但如果招生同工已经收到，重发会是同一条的第二份。","chat.leave.resend":"重发这条留言","chat.leave.useForm":"改用申请表",
  "brand.sub":"亚洲宣教神学院 · 清迈分院","brand.zoom":"查看校标大图","brand.sealSub":"AMAS 亚洲宣教神学院 · 泰国",
  "announce.brand":"AMAS 亚洲宣教神学院 · 清迈分院","announce.verse":"“我可以差遣谁呢？谁肯为我们去呢？”“我在这里，请差遣我！”— 以赛亚书 6:8","announce.moto":"装备今日的门徒 · 差遣明日的使者","announce.hot":"2026 届神学学士 B.Th 招生","announce.link":"查看招生信息 →",
  "nav.home":"首页","nav.about":"关于我们","nav.courses":"课程设置","nav.admissions":"招生信息","nav.tuition":"学费与支持","nav.life":"学院生活","nav.resources":"资源中心","nav.contact":"联系我们",
  "actions.apply":"申请入学","actions.login":"登录","actions.video":"观看介绍视频","actions.applyNow":"立即申请","actions.download":"下载 ↓","actions.view":"查看 →","actions.fill":"填写 →","actions.skip":"跳到主要内容","actions.backToTop":"↑ 顶部","actions.close":"关闭","actions.sending":"提交中…",
  "a11y.themeToNight":"切换到夜晚模式","a11y.themeToDay":"切换到白日模式","a11y.themeNight":"夜晚模式","a11y.themeDay":"白日模式","a11y.langSwitch":"切换语言（当前中文）","a11y.announcePause":"暂停公告滚动","a11y.announceResume":"继续公告滚动","a11y.openMenu":"打开菜单","a11y.closeMenu":"关闭菜单",
  "toast.themeNight":"已切换为夜晚模式","toast.themeDay":"已切换为白日模式","toast.applied":"申请资料已送出","toast.appliedDemo":"申请资料已提交（演示）","toast.inquiry":"咨询已送出","toast.inquiryDemo":"咨询已提交（演示）","toast.failed":"提交失败，请稍后再试","toast.timeout":"等待回应超时，请看弹窗内说明","toast.downloaded":"已下载占位文件","resources.unavailable":"「{name}」暂时无法下载","resources.notReady":"「{name}」尚未提供可下载的正式文件","resources.unavailableHint":"你可以直接联系招生同工索取，或先提交在线申请，我们会与你联络。","resources.checking":"正在检查「{name}」…","resources.timeout":"「{name}」检查超时","resources.timeoutHint":"网络似乎较慢，这不代表文件不存在。可以重试一次；若多次不成，再联系招生同工。","resources.retry":"重试","resources.contactLink":"联系招生同工","resources.applyLink":"在线申请",
  "meta.credits":"{n} 学分","hero.title":"亚洲宣教神学院","hero.sub":"ASIA MISSIONARY ASSOCIATION SEMINARY","hero.verse":"你们要去，使万民作我的门徒。","hero.verseRef":"— 马太福音 28:19",
  "hero.ai.title":"定制化神学 · 3 分钟看见你的信仰成长状态","hero.ai.sub":"10 道题 · 5 项初步状态 · 一条下一步建议 · 完整档案在「AMAS 神学院」App","hero.ai.go":"立即探索 →",
  "herometa.program":"项目","herometa.programVal":"神学学士 B.Th","herometa.startVal":"10月班已开课\n11月班招生中","herometa.start":"2026 届","herometa.mode":"学习","herometa.modeVal":"线上 + 线下",
  "accred.more":"查看认证详情 →","accred.title":"学术认证与资质","accred.intro":"AMAS 的以下学位课程已通过 Asia Theological Association (ATA) 的认证评估。","accred.bthName":"神学学士 Bachelor of Theology (B.Th.)","accred.mdivName":"道学硕士 Master of Divinity (M.Div.)","accred.dminName":"教牧学博士 Doctor of Ministry (D.Min.)","accred.bthNote":"经 Asia Theological Association (ATA) 认证","accred.note":"ATA 认证适用于上述列明的学位项目；认证范围与有效期以 ATA 出具的认证文件为准。",
  "actions.consult":"咨询招生","actions.applyBth":"申请神学学士 B.Th",
  "band.status":"总校审核并建立正式学籍","band.mode":"线上课程 + 清迈线下训练","band.adm":"2026 届神学学士 B.Th 招生",
  "admissions.facts.startLabel":"开课","admissions.facts.startValue":"10月班已开课 · 11月班招生中","admissions.facts.feeLabel":"费用","admissions.facts.feeValue":"欢迎咨询招生同工","admissions.facts.modeLabel":"模式","admissions.facts.modeValue":"线上 + 线下","admissions.facts.statusLabel":"学籍","admissions.facts.statusValue":"总校审核建立",
  "admissions.consultBtn":"先咨询，30 秒","admissions.applyBtn":"正式申请",
  "admissions.path.title1":"初次了解 AMAS？","admissions.path.title2":"从一次轻松的咨询开始。","admissions.path.s1":"快速咨询","admissions.path.s1d":"姓名 + 联系方式 + 城市 + 想了解什么","admissions.path.s2":"招生同工沟通","admissions.path.s2d":"确认课程、学籍、时间与适合程度","admissions.path.s3":"正式申请","admissions.path.s3d":"再填写完整信仰与服事资料",
  "about.title":"AMAS 亚洲宣教神学院<br>植根圣经 · 面向世界","about.body":"我们致力于以圣经真理为根基，结合跨文化视野与实践训练，装备学生成为忠心的传道人、牧者与宣教工人，在教会与世界中活出福音，见证神的国度。","about.link":"了解我们的异象与使命",
  "pillars.bible.title":"圣经为本","pillars.bible.body":"坚守圣经权威，深化真理根基，培养扎实的神学思考与属灵洞见。",
  "pillars.practice.title":"实践导向","pillars.practice.body":"理论与实践并重，课堂与事奉结合，装备学以致用的服侍能力。",
  "pillars.mission.title":"宣教视野","pillars.mission.body":"放眼全球，跨文化装备，回应大使命的呼召。",
  "pillars.life.title":"生命塑造","pillars.life.body":"注重属灵生命与品格塑造，成为合神心意的工人。",
  "stats.courses":"学士班课程 · 必修 35 + 选修 13","stats.flex.title":"灵活学习","stats.flex.body":"线上线下同步学习","stats.global.title":"全球视野","stats.global.body":"跨文化学习与宣教网络","stats.team.title":"牧者团队","stats.team.body":"资深牧者与教师同行","stats.year":"2026 届神学学士 B.Th 招生启动",
  "mission.aria":"异象与使命","mission.title":"不是只完成课程，<br>而是被装备去服事。","mission.desc":"我们把神学教育放回真实的教会、家庭、职场与宣教现场，让知识、生命与行动彼此连接。",
  "mission.vision.0":"培养通过神的话语和圣灵能力得到装备的牧者和宣教士。","mission.vision.1":"在亚洲国家建立通过神的话语和圣灵能力得到装备的宣教中心。","mission.vision.2":"在亚洲国家建立重视圣经和实践的神学校，培养该国本土牧者和工人。",
  "mission.items.0.title":"扎根真理","mission.items.0.body":"建立可靠的圣经诠释与神学基础。","mission.items.1.title":"塑造生命","mission.items.1.body":"以属灵操练、群体关系与品格成长为核心。","mission.items.2.title":"训练实践","mission.items.2.body":"把所学转化为讲道、牧养、门训与服事能力。","mission.items.3.title":"回应使命","mission.items.3.body":"勇于传福音，并装备跨文化宣教的视野与能力。",
  "courseCards.0.title":"四福音概论","courseCards.0.body":"四福音的整体脉络、基督见证与比较阅读。","courseCards.1.title":"马太福音","courseCards.1.body":"研读天国的信息，认识君王基督与门徒之道。","courseCards.2.title":"马可福音","courseCards.2.body":"跟随仆人基督的脚踪，认识十架之路。","courseCards.3.title":"路加福音","courseCards.3.body":"认识寻找失丧者的救主，与福音的普世性。","courseCards.4.title":"约翰福音","courseCards.4.body":"认识耶稣的身份与工作，因信祂的名得生命。","courseCards.5.title":"使徒行传","courseCards.5.body":"跟随初代教会的脚踪，看福音从耶路撒冷直到地极。","courseCards.6.title":"罗马书","courseCards.6.body":"系统研读因信称义的福音大纲与新生命之道。","courseCards.7.title":"哥林多前书","courseCards.7.body":"围绕教会秩序、十字架神学与群体建造研读书信。","courseCards.8.title":"哥林多后书","courseCards.8.body":"在软弱中认识神的安慰、能力与事奉者的职分。","courseCards.9.title":"加拉太书","courseCards.9.body":"持守唯独恩典的福音，活出圣灵里的自由。","courseCards.10.title":"以弗所书","courseCards.10.body":"认识教会作为基督身体的奥秘与在基督里的新生活。","courseCards.11.title":"腓立比书","courseCards.11.body":"在患难中以基督为至宝，学习喜乐与谦卑。","courseCards.12.title":"歌罗西书","courseCards.12.body":"认识基督的至高与丰盛，胜过一切虚假哲学。","courseCards.13.title":"帖撒罗尼迦前后书","courseCards.13.body":"主再来、复活、盼望、警醒与忍耐。","courseCards.14.title":"提摩太前书","courseCards.14.body":"学习教会的治理、职分与纯正教义的持守。","courseCards.15.title":"提摩太后书","courseCards.15.body":"从保罗的遗言学习忠心到底、传承福音。","courseCards.16.title":"提多书","courseCards.16.body":"建立健全的教会与合乎纯正教义的生活。","courseCards.17.title":"腓利门书","courseCards.17.body":"在一封短信中看见福音如何更新人际关系。","courseCards.18.title":"希伯来书","courseCards.18.body":"仰望更美的大祭司基督，持定所承认的指望。","courseCards.19.title":"雅各书","courseCards.19.body":"信心必有行为：智慧、言语与日常敬虔的操练。","courseCards.20.title":"彼得前书","courseCards.20.body":"作寄居的圣洁子民，在苦难中盼望荣耀。","courseCards.21.title":"彼得后书","courseCards.21.body":"在真知识中长进，警醒防备假师傅。","courseCards.22.title":"约翰一书","courseCards.22.body":"在光明、真理与爱中确知自己有永生。","courseCards.23.title":"约翰二书","courseCards.23.body":"在真理中行事相爱，谨防迷惑人的教导。","courseCards.24.title":"约翰三书","courseCards.24.body":"学习接待、同工与效法良善的榜样。","courseCards.25.title":"犹大书","courseCards.25.body":"为一次交付圣徒的真道竭力争辩。","courseCards.26.title":"启示录","courseCards.26.body":"从启示文学认识终末盼望与教会的得胜。","courseCards.27.title":"创世记","courseCards.27.body":"从起初认识创造、堕落与救赎的开端。","courseCards.28.title":"士师记","courseCards.28.body":"在各人任意而行的时代，看见神信实的拯救。","courseCards.29.title":"圣经综合概观","courseCards.29.body":"纵览全本圣经的结构、脉络与救赎主线。","courseCards.30.title":"圣经地理","courseCards.30.body":"借地理场景读懂圣经叙事。","courseCards.31.title":"研经标记法","courseCards.31.body":"以标记与归纳的方法，建立稳固的个人研经习惯。","courseCards.32.title":"旧约救赎预表神学","courseCards.32.body":"在经文与救赎历史中严谨认识预表及其指向。","courseCards.33.title":"基督教宗派与神学思想","courseCards.33.body":"主要传统、共同根基、重要分歧与合一。","courseCards.34.title":"平信徒系统神学","courseCards.34.body":"面向平信徒的教义总览，建立信仰框架。","courseCards.35.title":"福音派神学核心要义","courseCards.35.body":"把握福音派信仰的核心教义与立场。","courseCards.36.title":"处境化神学","courseCards.36.body":"在亚洲处境中忠于圣经地思考、表达与实践信仰。","courseCards.37.title":"基督教教育","courseCards.37.body":"以圣经原则建构教会与家庭的信仰教育。","courseCards.38.title":"改革宗（加尔文主义）与福音派神学","courseCards.38.body":"认识改革宗传统与福音派神学的渊源与异同。","courseCards.39.title":"基督教伦理","courseCards.39.body":"以圣经原则回应当代伦理议题。","courseCards.40.title":"世界观","courseCards.40.body":"辨析各样世界观，建立圣经的眼光。","courseCards.41.title":"宗教比较","courseCards.41.body":"认识主要宗教，持定福音的独特。","courseCards.42.title":"伊斯兰教理解","courseCards.42.body":"认识伊斯兰信仰与向穆斯林传福音。","courseCards.43.title":"中国异端","courseCards.43.body":"辨识异端邪说，持守纯正信仰。","courseCards.44.title":"新信徒事工","courseCards.44.body":"以系统方式陪伴初信者扎根信仰、融入教会。","courseCards.45.title":"新信徒教材","courseCards.45.body":"编写与使用初信栽培教材的实务。","courseCards.46.title":"基督徒生活基础","courseCards.46.body":"在日常生活中操练信仰、敬虔与见证。","courseCards.47.title":"确信生活","courseCards.47.body":"建立救恩确据，活出稳固而有盼望的信仰根基。","courseCards.48.title":"门徒生活","courseCards.48.body":"以门徒的身份跟随基督，建立稳定的生命节奏。","courseCards.49.title":"祷告与灵修生活","courseCards.49.body":"建立满有能力的祷告与稳定的灵修节奏。","courseCards.50.title":"礼拜学","courseCards.50.body":"认识崇拜的圣经意义与礼拜程序的安排。","courseCards.51.title":"传道法","courseCards.51.body":"掌握传福音的信息、方法与陪谈跟进之道。","courseCards.52.title":"异象与使命","courseCards.52.body":"教会使命、属灵异象与事奉方向。","courseCards.53.title":"小组运营","courseCards.53.body":"建立、带领与倍增健康的小组群体。","courseCards.54.title":"属灵争战","courseCards.54.body":"认识属灵争战的圣经原则，穿戴神所赐的全副军装。","courseCards.55.title":"神话语的内在医治","courseCards.55.body":"经文、祷告、身份、关系修复与生命更新。","courseCards.56.title":"讲道学","courseCards.56.body":"从释经到信息构成，学习忠实清晰的讲道。","courseCards.57.title":"讲道实习","courseCards.57.body":"在实际讲台操练中打磨讲道能力。","courseCards.58.title":"敬拜学","courseCards.58.body":"学习带领会众敬拜赞美的原则与技巧。","courseCards.59.title":"协谈学（牧会相谈）","courseCards.59.body":"学习倾听、辅导与属灵陪伴的基本功。","courseCards.60.title":"教会运营","courseCards.60.body":"从治理、同工配搭到事工规划的教会运营实务。","courseCards.61.title":"主日学教育","courseCards.61.body":"儿童与青少年主日学的理念与实务。","courseCards.62.title":"以色列文化","courseCards.62.body":"认识圣经背景中的以色列历史与文化。","courseCards.63.title":"世界教会史","courseCards.63.body":"纵览两千年教会的历程与属灵传承。","courseCards.64.title":"中国教会史与信仰根基","courseCards.64.body":"中国教会历史、信仰传承与处境中的持守。","courseCards.65.title":"希腊语","courseCards.65.body":"学习新约希腊文基础，直读原文经文。","courseCards.66.title":"希伯来语","courseCards.66.body":"掌握旧约希伯来文的入门要素。","courseCards.67.title":"人工智能与教牧实践","courseCards.67.body":"善用 AI 工具辅助讲章预备、牧养与事工管理。",
  "courses.filters.nt":"新约书卷","courses.filters.ot":"旧约书卷","courses.filters.tools":"语言与工具",
  "courses.title":"课程设置","courses.desc":"神学学士 B.Th 课程：必修 35 门、选修 13 门，另有 11 项实践训练；学分制、按科修读，毕业 100 学分。","courses.filterGroup":"课程筛选","courses.levelGroup":"按学位层级筛选","courses.byLevel":"学位层级","courses.note.all":"神学学士 B.Th：必修 35 门 · 96 学分，另有选修 13 门与 11 项实践训练，毕业学分 100。","courses.note.bth":"神学学士 B.Th：必修 35 门 · 96 学分，另有选修 13 门与 11 项实践训练，毕业学分 100。","courses.note.mdiv":"道学硕士 M.Div 的课程方案与逐课学分仍在制定中，确定前不显示学分。","courses.note.dmin":"教牧学博士 D.Min 的课程方案与逐课学分仍在制定中，确定前不显示学分。","courses.note.none":"这些课程暂未归入任何学位方案。","courses.byCategory":"课程分类","courses.levels.all":"全部层级","courses.levels.bth":"神学学士 B.Th","courses.levels.mdiv":"道学硕士 M.Div","courses.levels.dmin":"教牧学博士 D.Min","courses.levels.none":"其他课程","courses.credits":"{n} 学分","courses.ctaNote":"课程的开课批次、修读年限与申请条件，请咨询招生同工。","courses.ctaAdmissions":"查看招生信息","courses.filters.all":"全部","courses.filters.bible":"圣经基础与研经","courses.filters.theology":"神学与思想","courses.filters.ministry":"实践神学与牧养","courses.searchLabel":"按课程名称或编号搜索","courses.searchPlaceholder":"搜索课程名称或编号…","courses.searchClear":"清空搜索","courses.noResult":"没有找到匹配「{q}」的课程。可以换个关键词，或清空搜索看全部。","courses.count":"已显示 {n} 门课程","courses.more":"展开全部课程（还有 {n} 门）","courses.less":"收起课程列表",
  "programs.title":"培养项目","programs.desc":"学分制 · 按科修读、按科缴费：从神学学士到博士研究，修满学分即可毕业；2026 届 B.Th 招生已开放，欢迎咨询了解。",
  "programs.degree.title":"学位课程","programs.degree.sub":"学分制逐科修读，修满规定学分即毕业；学籍由 AMAS 总校审核建立","programs.equip.title":"证书与装备课程","programs.equip.sub":"面向在职牧者与平信徒的短期训练",
  "programs.items.laycert.badge":"证书","programs.items.laycert.name":"平信徒指导者课程","programs.items.laycert.desc":"36 学分 · 每 3 个月集中学习 10 天 · 修满即结业","programs.items.pdip.badge":"文凭","programs.items.pdip.name":"牧会训练课程","programs.items.pdip.desc":"60 学分 · 可在线按科学习 · 修毕获结业证","application.programs.laycert":"平信徒指导者课程（证书）","application.programs.pdip":"牧会训练课程（文凭）",
  "programs.items.bth.name":"神学学士","programs.items.bth.desc":"10月班已开课 · 11月班招生中 · 100 学分 · 按科修读、线上 + 线下",
  "programs.items.gdip.name":"教牧学研究硕士","programs.items.gdip.desc":"按科修读 · 可衔接 M.Div",
  "programs.items.mdiv.name":"道学硕士","programs.items.mdiv.desc":"按科修读 · 面向全职事奉的完整神学与教牧装备",
  "programs.items.dmin.name":"教牧学博士","programs.items.dmin.desc":"D.Min · 研究与实践（含论文）",
  "programs.items.pastor.badge":"进修","programs.items.pastor.name":"牧会者进修","programs.items.pastor.desc":"在职牧者的持续装备与更新",
  "programs.items.preaching.badge":"讲道","programs.items.preaching.name":"讲道学校","programs.items.preaching.desc":"从释经到宣讲的集中训练",
  "programs.items.missionary.badge":"宣教","programs.items.missionary.name":"宣教士训练","programs.items.missionary.desc":"跨文化事奉的呼召分辨与差派预备",
  "programs.note":"各项目的开课批次、修读年限与申请条件，请通过「申请入学」或联系方式咨询招生同工。",
  "nav.programs":"培养项目",
  "digital.title":"数字校园","digital.desc":"学院正在建设自己的学习平台，把课程、资源与群体连接在同一个入口。",
  "digital.items.0.title":"远程课堂","digital.items.0.body":"正在修读的课程、直播讲座与课后回放汇总到一个入口，适合移动端连续学习。",
  "digital.items.1.title":"图书馆资源","digital.items.1.body":"讲义、音频与研究资料在图书馆与课程资料页同步出现，减少来回查找。",
  "digital.items.2.title":"校友社群","digital.items.2.body":"讨论、代祷、导师反馈与语音房，让学习与群体生活彼此连接。",
  "digital.ai.cta":"3 分钟快速探索 · 抢先体验","digital.ai.ctaNote":"完整信仰成长档案（12 项事奉倾向 · 四层分别测量）在「AMAS 神学院」App 端建立。",
  "digital.app.web":"打开网页版 App",
  "digital.ai.title":"定制化神学 · AI 个性化装备","digital.ai.quote":"“不是每个人都需要从同一课开始。”","digital.ai.body":"AI 将根据你的信仰、圣经、神学、生命与服事处境进行对话式评估，生成你的神学成长画像，并为你设计专属的装备路径——学习中持续评估、动态调整，直到差遣你进入真实服事。","digital.ai.f0":"认识你","digital.ai.f1":"评估","digital.ai.f2":"成长画像","digital.ai.f3":"专属路径","digital.ai.f4":"持续调整","digital.items.3.title":"课程试听","digital.items.3.body":"精选免费公开课先听为快，体验课堂再决定报读。","digital.items.4.title":"课程路径","digital.items.4.body":"从证书课程到博士研究，阶梯式路径一目了然。","digital.items.5.title":"在线咨询","digital.items.5.body":"公告、答疑与招生咨询随时在手，同工及时回应。",
  "digital.note.label":"开发中：","digital.note.body":"学习 App 正在内部测试，正式发布后将在此提供下载入口。",
  "admissions.title":"2026 届神学学士 B.Th 招生","admissions.desc":"为愿意认真装备、持续成长并参与服事的人提供灵活、实践导向的神学教育路径。","tuition.title":"学费与学习支持","tuition.motto":"让愿意接受装备的人，都有继续学习的道路。","tuition.mode":"按科修读 · 按科缴费",
  "tuition.p1":"AMAS 采用按科修读、按科缴费的方式。学员根据自己的学习进度选修课程，不需要一次承担整学期或整学年的费用，让学习安排更加灵活，也减轻一次性经济压力。具体课程费用，请亲自向招生同工咨询了解。",
  "tuition.p2":"我们相信，神学装备需要学员认真投入，也需要学校、教师与服事团队共同承担教学成本。因此，正常缴纳课程费用，是对学习的委身，也是对教学事工的支持。",
  "tuition.v1":"“人若有愿作的心，必蒙悦纳，乃是照他所有的，并不是照他所无的。”","tuition.v1ref":"—— 哥林多后书 8:12",
  "tuition.p3":"因此，经济上的困难不应成为一个人接受神学装备的拦阻。对于确有经济困难、但愿意认真学习并接受装备的学员，可以主动向招生或教务同工说明实际情况，学校会根据个人情况，提供适当的学费减免、分期缴费或其他学习支持方案。",
  "tuition.p4":"我们的原则不是简单地“降低学费”，而是希望每一位真正愿意学习的人，都能够找到一条可以继续装备的道路。",
  "tuition.v2":"“在道理上受教的，当把一切需用的供给施教的人。”","tuition.v2ref":"—— 加拉太书 6:6",
  "tuition.p5":"AMAS 盼望建立健康的学习文化：有能力的学员正常承担学费；有困难的学员可以获得帮助；有余力的人也可以通过<a href=\"#giving\">奉献支持</a>其他学员接受装备。",
  "tuition.ctaFee":"了解课程费用","tuition.ctaAid":"申请学习支持",
  "tuition.pr.title":"学费原则","tuition.pr.0":"课程费用按科计算，具体金额请亲自咨询招生同工","tuition.pr.1":"按科缴费，不要求一次缴清全年费用","tuition.pr.2":"经济困难者可申请个别评估与学习支持","tuition.pr.3":"学校不会单纯因为经济困难而拒绝一个认真寻求装备的学员","tuition.pr.4":"具体减免、分期及支持方式由学校个别沟通决定",
  "life.title":"学习不是孤立发生的。","life.desc":"课堂、门训、小组、教会服事与真实生活共同构成神学教育。","life.items.0.title":"导师同行","life.items.0.body":"课程之外，重视生命陪伴与方向辨识。","life.items.0.p0":"定期的一对一生命陪伴与代祷","life.items.0.p1":"学习方向与服事召命的辨识","life.items.0.p2":"与资深牧者同行的属灵网络","life.items.1.title":"小组学习","life.items.1.body":"透过讨论、案例与彼此回应深化学习。","life.items.1.p0":"固定学习小组，彼此守望同行","life.items.1.p1":"课程讨论、案例分享与彼此回应","life.items.1.p2":"跨地区学员的线上团契生活","life.items.2.title":"实践服事","life.items.2.body":"把所学带入教会、家庭、职场与宣教现场。","life.items.2.p0":"与本地教会配搭的服事岗位","life.items.2.p1":"传道、门训、探访等实践安排","life.items.2.p2":"清迈线下密集训练与实践周","life.items.3.title":"敬拜与灵修","life.items.3.body":"在敬拜与祷告中扎根，生命先于事奉。","life.items.3.p0":"规律的灵修与祷告操练","life.items.3.p1":"参与崇拜聚会与礼拜服事","life.items.3.p2":"在群体中培养敬虔与品格",
  "life.rhythm.title":"每周学习节奏","life.rhythm.0":"线上课程与阅读作业","life.rhythm.1":"小组讨论与彼此回应","life.rhythm.2":"门训与导师时间","life.rhythm.3":"教会服事与生活实践",
  "resources.title":"资源中心","resources.searchLabel":"搜索资源","resources.searchPlaceholder":"搜索资源…","resources.count":"找到 {n} 项资源","resources.items.0":"新生入学手册","resources.items.1":"B.Th 课程目录","resources.items.2":"学费与学习支持","resources.items.3":"在线申请（快速通道）","resources.items.4":"入学申请表（总校统一 PDF）","resources.items.5":"上传已填写的申请表","actions.upload":"上传 ↑","upload.name":"姓名","upload.contact":"联系方式（邮箱 / 微信 / 电话）","upload.file":"选择已填写的申请表（Word 或 PDF）","upload.submit":"上传并提交","upload.note":"资料将直接发送至招生同工邮箱；提交后会在新页面显示确认。","upload.hint":"支持 Word 或 PDF，单个文件不超过 {max}。","upload.badType":"这个文件格式不支持。请上传 {types} 格式的申请表；你填的内容已保留。","upload.tooBig":"文件 {size} 超过了 {max} 的上限。请压缩后再传，或直接联系招生同工；你填的内容已保留。","upload.popupBlocked":"浏览器拦截了确认页面。请允许本站弹出窗口后再点一次「上传并提交」；你填的内容已保留。","upload.pending":"表单已交给上传通道，本页无法确认是否送达。请到新打开的确认页核实结果；若没有出现确认页，或页面上没有成功字样，请返回这里重试，或直接联系招生同工。你填的内容已保留。",
  "courses.filters.history":"历史与文化","training.0":"通读圣经训练（3 次） · 1 学分","training.1":"背诵圣经训练 · 1 学分","training.2":"家庭礼拜训练 · 1 学分","training.3":"人际关系训练 · 1 学分","training.4":"奉献训练 · 1 学分","training.title":"实践训练（11 项）","training.note":"以下 11 项实践训练由学校检查认定，学分计入毕业学分。","verse.courses":"“你当竭力在神面前得蒙喜悦，作无愧的工人，按着正意分解真理的道。”","verse.coursesRef":"— 提摩太后书 2:15","verse.adm":"“来跟从我，我要叫你们得人如得鱼一样。”","verse.admRef":"— 马太福音 4:19","verse.life":"“铁磨铁，磨出刃来；朋友相感也是如此。”","verse.lifeRef":"— 箴言 27:17","verse.digital":"“你的话是我脚前的灯，是我路上的光。”","verse.digitalRef":"— 诗篇 119:105","verse.res":"“圣经都是神所默示的，于教训、督责、使人归正、教导人学义都是有益的。”","verse.resRef":"— 提摩太后书 3:16",
  "footer.desc":"植根圣经、扎根祷告，装备走向亚洲禾场的工人。清迈分院与线上课堂，共同服务华人教会与跨文化宣教。","footer.c1":"学院","footer.c2":"学习","footer.c3":"开始",
  "faq.title":"常见问题","faq.items.0.q":"没有神学背景可以申请吗？","faq.items.0.a":"可以。我们更看重持续学习、遵守学习纪律与认真接受装备的意愿。","faq.items.1.q":"课程全部线上吗？","faq.items.1.a":"以灵活学习为原则，包含线上课程，同时鼓励参与清迈线下门训、实践与群体学习。","faq.items.2.q":"完成后由谁建立学籍和颁发学位？","faq.items.2.a":"学籍由 AMAS 总校审核建立，并按学校正式制度完成毕业与学位流程。","faq.items.3.q":"如何开始申请？","faq.items.3.a":"点击“申请入学”，填写基础资料与学习动机，之后由招生同工联络并说明下一步。",
  "giving.cta":"了解参与方式","giving.ctaNote":"具体方式由同工一对一说明。",
  "giving.title":"奉献支持","giving.verse":"“各人要随本心所酌定的，不要作难，不要勉强，因为捐得乐意的人是神所喜爱的。”","giving.verseRef":"—— 哥林多后书 9:7","giving.desc":"神学教育是一场同工的事奉。你的奉献将帮助愿意受装备的学员走完学习的路，也支持教学与宣教事工继续前行。","giving.d1":"学员助学","giving.d1b":"资助经济困难的学员完成装备","giving.d2":"教学事工","giving.d2b":"支持教师团队与课程建设","giving.d3":"宣教士训练","giving.d3b":"支持差派预备中的工人","giving.ok":"已收到，愿主纪念你的摆上！","giving.fail":"服务器拒绝了这次发送，没有送达。请稍后再试，或直接联系我们。","giving.unsure":"没能拿到服务器的回应，无法确认是否已送达。你填的内容都还在。建议先直接联系我们核实，确认没收到再重新发送，以免重复。","giving.note":"奉献完全出于自愿，用于学员助学、教学与宣教事工；如需了解奉献的使用情况，欢迎随时与我们联系。","faq.items.4.q":"我可以怎样支持 AMAS？","faq.items.4.a":"欢迎以代祷参与，也可以为学员助学、教学与宣教事工奉献，详见「奉献支持」版块；把学院介绍给身边合适的人同样是宝贵的支持。",
  "promo.tab":"2026 届招生进行中","promo.title":"2026 届神学学士 B.Th 招生中","promo.desc":"线上 + 清迈线下 · 按科修读 · 10月班已开课，11月班正在招生。想先了解一下？招生助手随时为你解答。","promo.ask":"立即咨询","promo.apply":"申请入学","admissions.countdown":"10月班已开课 · 11月班招生中","admissions.started":"10月班已开课 · 11月班招生中","actions.copy":"复制","toast.copied":"已复制","faq.ask.title":"还有其他问题？","faq.ask.desc":"AI 咨询助手可以随时解答；也可以直接留言给招生同工，我们会尽快回复你。","faq.ask.ai":"问 AI 咨询助手","faq.ask.leave":"给招生同工留言",
  "contact.title":"想进一步了解？","contact.desc":"留下你的问题，我们会通过你提供的联系方式回复。","contact.locationLabel":"地区","contact.studyLabel":"学习","contact.studyValue":"线上 + 线下","contact.emailLabel":"邮箱","contact.phoneLabel":"电话（泰国）","contact.phoneCNLabel":"电话（中国）","contact.lineLabel":"Line","contact.wechatLabel":"微信",
  "form.name":"姓名","form.contact":"邮箱 / Line / 微信","form.message":"想咨询的内容","form.send":"发送咨询",
  "form.okDemo":"已收到。当前演示版将咨询保存在本机浏览器中。","form.ok":"已收到，我们会尽快通过你留下的方式联络你。","form.error":"服务器拒绝了这次提交，没有送达。请稍后再试，或直接与我们联系。","form.unsure":"没能拿到服务器的回应，无法确认是否已送达。你填的内容都还在。建议先直接联系我们核实，确认没收到再重新提交，以免重复。",
  "video.title":"学院介绍视频","video.placeholder":"这里已经预留视频播放器位置。将来把 YouTube / Vimeo / 本地 MP4 链接接入即可。",
  "application.title":"入学申请","application.hint":"本表与总校《神学校入学申请表》栏位一致；标「选填」的可以先空着，招生同工之后会与你补齐。","application.pleaseSelect":"请选择",
  "application.fields.nameZh":"中文姓名","application.fields.nameEn":"英文姓名","application.fields.gender":"性别","application.fields.birth":"出生年月","application.fields.nationality":"国籍","application.fields.language":"主要使用语言","application.fields.phone":"手机","application.fields.email":"Email / QQ / 微信","application.fields.city":"居住地址",
  "application.fields.church":"目前参与的教会","application.fields.churchType":"教会类型","application.fields.conversion":"初信日期（约）","application.fields.baptism":"受洗日期（约）","application.fields.role":"目前服事 / 角色","application.fields.referrer":"介绍人及联系电话",
  "application.fields.program":"申请修读项目","application.fields.eduLevel":"最高学历","application.fields.eduSchool":"毕业学校（选填）","application.edu.secondary":"高中及以下","application.edu.college":"大专","application.edu.bachelor":"本科","application.edu.master":"硕士及以上","application.fields.mode":"偏好的学习方式","application.fields.gifts":"恩赐（选填）","application.fields.motivation":"自我介绍及信仰见证","application.ph.motivation":"可以从这四点写起，写多写少都可以，真实即可，不需要华丽的文字：\n1. 你是怎么信主的？生命中有过什么转折？\n2. 目前在教会或工场有哪些服事？\n3. 为什么在这个阶段想接受神学装备？\n4. 盼望日后如何服事神与人？",
  "application.genders.male":"男","application.genders.female":"女",
  "application.languages.mandarin":"普通话","application.languages.cantonese":"广东话","application.languages.other":"其他",
  "application.churchTypes.tspm":"三自教会","application.churchTypes.house":"家庭教会","application.churchTypes.other":"其他",
  "application.programs.bth":"神学学士 B.Th（2026 届招生）","application.programs.gdip":"教牧学研究硕士 G.DIP","application.programs.mdiv":"道学硕士 M.DIV","application.programs.dmin":"道学 / 宣教博士 D.MIN / D.MISS","application.programs.pastor":"牧会者进修","application.programs.preaching":"讲道学校","application.programs.missionary":"宣教士训练",
  "application.modes.online":"线上为主","application.modes.onsite":"线下为主","application.modes.hybrid":"线上 + 线下",
  "application.consent":"我确认以上资料真实，并愿意接受学校后续联系与入学说明。","application.back":"上一步","application.next":"下一步","application.submit":"提交申请",
  "application.okDemo":"申请已保存在本机演示数据中。正式上线时需要接入后端/数据库。","application.ok":"申请已送出，招生同工会尽快与你联络。","application.error":"服务器拒绝了这次提交（资料可能不符合要求），没有送达。请检查填写内容后重试，或用下方联系方式联络我们。","application.unsure":"没能拿到服务器的回应，无法确认申请是否已送达。你填的内容都还在，弹窗也没有关闭。建议先用下方联系方式向招生同工核实是否收到，确认没收到再重新提交，以免重复递交同一份申请。","application.timeout":"等待服务器回应超时，无法确认申请是否已送达。你填的内容都还在，弹窗也没有关闭。建议先用下方联系方式向招生同工核实是否收到，确认没收到再重新提交，以免重复递交同一份申请。",
  "application.stepOf":"第 {n} 步，共 4 步",
  "review.fullName":"中文姓名","review.englishName":"英文姓名","review.gender":"性别","review.birth":"出生年月","review.nationality":"国籍","review.language":"使用语言","review.phone":"手机","review.email":"Email / QQ / 微信","review.location":"居住地址","review.church":"教会","review.churchType":"教会类型","review.conversionDate":"初信日期","review.baptismDate":"受洗日期","review.role":"服事 / 角色","review.referrer":"介绍人","review.program":"申请项目","review.eduLevel":"最高学历","review.eduSchool":"毕业学校","review.mode":"学习方式","review.gifts":"恩赐","review.motivation":"自我介绍及信仰见证",
  "application.fields.phoneFixed":"固定电话（选填）","application.fields.churchPhone":"教会电话（选填）","application.fields.family":"家庭状况（选填）","application.fields.familyStatus":"家庭状况说明（选填）","application.fields.health":"健康状况（选填）","application.fields.personality":"性格（选填）","application.fields.eduRows":"学历（从最高学历填起，选填）","application.fields.workRows":"工作 / 事奉简历（选填）","application.fields.vision":"异象（选填）","application.programs.dip":"大学 DIP","application.ph.school":"学校","application.ph.city":"城市","application.ph.start":"入学年月","application.ph.end":"毕业年月","application.ph.degree":"学位或文凭","application.ph.org":"教会或机构名","application.ph.from":"开始年月","application.ph.to":"离职年月","application.ph.title":"职位","application.ph.rel":"关系","application.ph.name":"姓名","application.ph.birth":"出生年月","application.ph.faith":"信仰","review.phone_fixed":"固定电话","review.phone_church":"教会电话","review.family":"家庭成员","review.family_status":"家庭状况","review.health":"健康状况","review.personality":"性格","review.edu":"学历","review.work":"工作 / 事奉简历","review.vision":"异象",
  "board.aria":"线上课堂与通知","board.live":"线上课堂","board.guest":"欢迎旁听","board.join":"进入线上课堂","board.id":"会议号","board.pw":"密码","board.video":"课程介绍 · 开学导言","board.yt":"YouTube 观看","board.cn":"国内观看","board.ann":"通知公告"
 },
 en: {
  /* 学士班 B.Th 课程（2026-11-27 Enos：按 mdiv课程设置.docx 统一；数据源 scripts/data/bth-curriculum.json） */
  "bthCourse.0.title":"New Believer Ministry","bthCourse.0.body":"Systematically grounding new believers and integrating them into church.","bthCourse.1.title":"New Believer Education Materials","bthCourse.1.body":"Writing and using discipleship materials for new believers.","bthCourse.2.title":"Liturgics","bthCourse.2.body":"The biblical meaning of worship and ordering a service.","bthCourse.3.title":"Healing through God's Word","bthCourse.3.body":"Declaring Scripture, interceding and caring for the sick.","bthCourse.4.title":"Lay Nurture (Assurance)","bthCourse.4.body":"Assurance of salvation and a stable, hope-filled faith.","bthCourse.5.title":"Lay Nurture (Discipleship)","bthCourse.5.body":"Following Christ as a disciple with a steady rhythm of life.","bthCourse.6.title":"Homiletics","bthCourse.6.body":"From exegesis to sermon form: faithful, clear preaching.","bthCourse.7.title":"Evangelism","bthCourse.7.body":"The message, methods and follow-up of sharing the gospel.","bthCourse.8.title":"Small Groups","bthCourse.8.body":"Building, leading and multiplying healthy small groups.","bthCourse.9.title":"Bible Survey","bthCourse.9.body":"The structure, storyline and redemptive thread of the whole Bible.","bthCourse.10.title":"Romans","bthCourse.10.body":"A systematic study of justification by faith and the new life.","bthCourse.11.title":"Systematic Theology 1","bthCourse.11.body":"Systematic theology, part one: a whole framework of doctrine and a firm foundation of faith.","bthCourse.12.title":"One-Day Inner Healing","bthCourse.12.body":"A one-day intensive: understanding and experiencing inner healing in truth and the Spirit.","bthCourse.13.title":"Acts","bthCourse.13.body":"The gospel from Jerusalem to the ends of the earth through the early church.","bthCourse.14.title":"Preaching Practicum 1","bthCourse.14.body":"Sharpening preaching through real pulpit practice.","bthCourse.15.title":"Systematic Theology 2","bthCourse.15.body":"Systematic theology, part two: going deeper into the major doctrines.","bthCourse.16.title":"Matthew","bthCourse.16.body":"The message of the Kingdom: Christ the King and the way of discipleship.","bthCourse.17.title":"Culture of Israel","bthCourse.17.body":"The history and culture of Israel behind the biblical text.","bthCourse.18.title":"Greek","bthCourse.18.body":"New Testament Greek basics for reading the original text.","bthCourse.19.title":"John","bthCourse.19.body":"Who Jesus is and what he did, that you may have life in his name.","bthCourse.20.title":"World Church History","bthCourse.20.body":"Two thousand years of the church and its spiritual heritage.","bthCourse.21.title":"Leading Praise","bthCourse.21.body":"Principles and skills for leading congregational worship.","bthCourse.22.title":"1 Corinthians","bthCourse.22.body":"Church order, the theology of the cross and building community.","bthCourse.23.title":"Preaching Practicum 2","bthCourse.23.body":"Further pulpit practice building on Practicum 1.","bthCourse.24.title":"Inner Healing","bthCourse.24.body":"Healing and freedom from inner wounds in truth and the Spirit.","bthCourse.25.title":"Hebrews","bthCourse.25.body":"Christ the greater High Priest; hold fast the hope we confess.","bthCourse.26.title":"Pastoral Counselling","bthCourse.26.body":"Listening, counselling and spiritual accompaniment.","bthCourse.27.title":"Chinese Church History","bthCourse.27.body":"The gospel's arrival in China and the growth of the Chinese church.","bthCourse.28.title":"Ephesians","bthCourse.28.body":"The mystery of the church as Christ's body and the new life in him.","bthCourse.29.title":"Church Administration","bthCourse.29.body":"Governance, team work and ministry planning in practice.","bthCourse.30.title":"Systematic Theology 3","bthCourse.30.body":"Systematic theology, part three: completing the major doctrines and applying them in ministry.","bthCourse.31.title":"Basic Hebrew","bthCourse.31.body":"Essentials of Old Testament Hebrew.","bthCourse.32.title":"AI & Pastoral Practice","bthCourse.32.body":"Using AI tools wisely for sermon prep, care and ministry management.","bthCourse.33.title":"Revelation","bthCourse.33.body":"Apocalyptic literature, final hope and the victory of the church.","bthCourse.34.title":"Spiritual Warfare","bthCourse.34.body":"Biblical principles of spiritual warfare and the armour of God.","bthCourse.35.title":"Genesis","bthCourse.35.body":"Creation, fall and the beginnings of redemption.","bthCourse.36.title":"Leviticus","bthCourse.36.body":"The holy God, sacrifice and atonement, and the call to a holy life.","bthCourse.37.title":"Christian Ethics","bthCourse.37.body":"Responding to contemporary ethical issues with biblical principles.","bthCourse.38.title":"Children's Education","bthCourse.38.body":"Philosophy and practice of faith education for children.","bthCourse.39.title":"Comparative Religion","bthCourse.39.body":"Understanding major religions and the uniqueness of the gospel.","bthCourse.40.title":"Understanding Islam","bthCourse.40.body":"Islamic belief and sharing the gospel with Muslims.","bthCourse.41.title":"The Church of Three","bthCourse.41.body":"A small-church model of mutual care and disciple-making in groups of three.","bthCourse.42.title":"Bible Geography","bthCourse.42.body":"Reading the biblical narrative through its lands and places.","bthCourse.43.title":"Understanding Worldviews","bthCourse.43.body":"Discerning worldviews and building a biblical perspective.","bthCourse.44.title":"Pastoral Case Studies: Success and Failure","bthCourse.44.body":"Lessons from real pastoral cases, both successes and failures.","bthCourse.45.title":"Leadership","bthCourse.45.body":"The character, vision and team leadership of a spiritual leader.","bthCourse.46.title":"Cults in China","bthCourse.46.body":"Recognising heresies and holding to sound faith.","bthCourse.47.title":"Power Prayer","bthCourse.47.body":"Prayer and intercession in faith, relying on the power of the Holy Spirit.","courses.cat.practical":"Practical Theology","courses.cat.biblical":"Biblical Theology","courses.cat.systematic":"Systematic Theology","courses.cat.historical":"Historical Theology","courses.cat.language":"Languages","courses.cat.other":"Other","courses.kind.required":"Required","courses.kind.elective":"Elective","training.5":"Sermon writing training (100 sermons / 600+ pages) · 3 credits","training.6":"Prayer training (1 hour a day; 100 days = 1 credit) · 1–3 credits","training.7":"Evangelism training (5 people reached = 1 credit) · 1–3 credits","training.8":"Quiet Time (Q.T) training (100 days = 1 credit) · 1–3 credits","training.9":"Morning prayer training (100 days = 1 credit) · 1–3 credits","training.10":"Church planting training · 3 credits",
  "chat.open":"Open live chat","chat.title":"Admissions Assistant","chat.subtitle":"Instant answers · leave a message","chat.placeholder":"Type a question…","chat.send":"Send","chat.note":"Auto-replies are based on this site; messages are forwarded to the admissions team.",
  "chat.greeting":"Peace! I am the AMAS admissions assistant. Ask me about applications, tuition or courses — or leave a message for the admissions team. How can I help?","chat.timeout":"No reply came back this time — the network may be slow. Your question is back in the box, so you can try again; or leave a message for the admissions team.","chat.retry":"Try again","chat.fallback":"I do not have a confident answer for that. Leave a message and the admissions team will get back to you.",
  "chat.chips.apply":"How do I apply?","chat.chips.tuition":"Tuition fees?","chat.chips.courses":"What courses?","chat.chips.mode":"How are classes held?","chat.chips.leave":"Leave a message",
  "chat.chips.human":"Talk to a Person","chat.human.intro":"Sure — you can reach our admissions team directly (we usually reply the same day):","chat.human.wechat":"WeChat {id} · tap to copy","chat.human.line":"Line {id} · tap to copy","chat.human.note":"Please mention \u201cAMAS inquiry\u201d when adding us. You can also leave a message here and we will contact you.",
  "chat.kb.apply":"Click Apply and complete the online form (about 3 minutes). The admissions team will contact you with next steps. A full Word application form is also available in Resources.",
  "chat.kb.tuition":"Tuition is charged per course, paid course by course. For specific amounts, please contact our admissions team directly. Students facing financial hardship may ask about fee reduction, instalments or other learning support.","chat.kb.tuitionBtn":"Tuition & support",
  "chat.kb.courses":"The B.Th curriculum has 35 required courses (96 credits) across practical, biblical, systematic and historical theology and languages, plus 13 electives and 11 practical trainings reviewed by the school. Credit-based, course by course; 100 credits to graduate. Master's and doctoral curricula are not published yet - please contact the admissions team.","chat.kb.coursesBtn":"Browse courses",
  "chat.kb.programs":"Degree programs are credit-based and taken course by course: B.Th (100 credits to graduate), G.Dip / Master of Ministry Studies, M.Div and D.Min / Doctor of Ministry. B.Th Class of 2026 classes began in October 2026, and enrollment is still open. Credit requirements for the master's and doctoral programs are not published yet; certificate and equipping tracks are not open for application at this time - please contact the admissions team if you need them.","chat.kb.programsBtn":"View programs",
  "chat.kb.mode":"Flexible online + in-person study: online coursework combined with in-person discipleship in Chiang Mai. B.Th Class of 2026 classes began in October 2026; enrollment remains open.",
  "chat.kb.contact":"You can reach us via:","chat.kb.contactEmpty":"Contact details will be published soon. You can leave a message right here, or use the inquiry form at the bottom of the page.",
  "chat.kb.location":"The teaching center is in Chiang Mai, Thailand, with online study available.",
  "chat.kb.video":"We have an introduction video you can watch.",
  "chat.leave.askName":"Happy to pass that on. What is your name?","chat.leave.askContact":"Please leave your contact (WeChat / email / phone):","chat.leave.askContent":"What would you like to tell the admissions team?",
  "chat.leave.done":"Message sent — the admissions team will reply soon. Anything else?","chat.leave.doneDemo":"Message saved (demo mode; it will reach the admissions team once the site goes live). Anything else?","chat.leave.fail":"Sorry, the server rejected this message, so it was not sent. You can resend it — nothing was lost.","chat.leave.unsure":"We did not get a reply from the server, so we cannot confirm whether this message arrived. Nothing was lost and you can resend; but if the admissions team already received it, resending makes a second copy.","chat.leave.resend":"Resend this message","chat.leave.useForm":"Use the application form",
  "brand.sub":"CHIANG MAI BRANCH","brand.zoom":"View the school seal","brand.sealSub":"Asia Missionary Association Seminary · Thailand",
  "announce.brand":"AMAS · Chiang Mai Branch","announce.verse":"\"Whom shall I send? And who will go for us?\" \"Here am I. Send me!\" — Isaiah 6:8","announce.moto":"Equipping disciples today · Sending missionaries tomorrow","announce.hot":"2026 B.Th Admissions","announce.link":"Admissions Info →",
  "nav.home":"Home","nav.about":"About","nav.courses":"Courses","nav.admissions":"Admissions","nav.tuition":"Tuition","nav.life":"Student Life","nav.resources":"Resources","nav.contact":"Contact",
  "actions.apply":"Apply","actions.login":"Log In","actions.video":"Watch Introduction","actions.applyNow":"Apply Now","actions.download":"Download ↓","actions.view":"View →","actions.fill":"Fill in →","actions.skip":"Skip to main content","actions.backToTop":"↑ TOP","actions.close":"Close","actions.sending":"Sending…",
  "a11y.themeToNight":"Switch to night mode","a11y.themeToDay":"Switch to day mode","a11y.themeNight":"Night mode","a11y.themeDay":"Day mode","a11y.langSwitch":"Switch language (currently English)","a11y.announcePause":"Pause the announcement ticker","a11y.announceResume":"Resume the announcement ticker","a11y.openMenu":"Open menu","a11y.closeMenu":"Close menu",
  "toast.themeNight":"Night mode on","toast.themeDay":"Day mode on","toast.applied":"Application sent","toast.appliedDemo":"Application submitted (demo)","toast.inquiry":"Inquiry sent","toast.inquiryDemo":"Inquiry submitted (demo)","toast.failed":"Submission failed, please try again","toast.timeout":"Timed out — see the note in the form","toast.downloaded":"Placeholder file downloaded","resources.unavailable":"\u201c{name}\u201d cannot be downloaded right now","resources.notReady":"No official file is available yet for \u201c{name}\u201d","resources.unavailableHint":"You can ask the admissions team for it directly, or submit the online application and we will get in touch.","resources.checking":"Checking \u201c{name}\u201d\u2026","resources.timeout":"Checking \u201c{name}\u201d timed out","resources.timeoutHint":"The network looks slow. This does not mean the file is missing. Try again; if it keeps failing, contact the admissions team.","resources.retry":"Try again","resources.contactLink":"Contact admissions","resources.applyLink":"Apply online",
  "meta.credits":"{n} Credits","hero.title":"Asia Missionary Association Seminary","hero.sub":"亚洲宣教神学院 · CHIANG MAI, THAILAND","hero.verse":"Go therefore and make disciples of all nations.","hero.verseRef":"— Matthew 28:19",
  "hero.ai.title":"Personalized Theology · See your faith-growth status in 3 minutes","hero.ai.sub":"10 questions · 5 quick indicators · one next step · full profile in the AMAS Seminary app","hero.ai.go":"Start exploring →",
  "herometa.program":"Program","herometa.programVal":"B.Th — Bachelor of Theology","herometa.startVal":"Oct class: in session\nNov class: enrolling","herometa.start":"Class of 2026","herometa.mode":"Format","herometa.modeVal":"Online + On-site",
  "accred.more":"View accreditation →","accred.title":"Academic Accreditation","accred.intro":"The following degree programs of AMAS have been accredited by the Asia Theological Association (ATA).","accred.bthName":"Bachelor of Theology (B.Th.)","accred.mdivName":"Master of Divinity (M.Div.)","accred.dminName":"Doctor of Ministry (D.Min.)","accred.bthNote":"Accredited by the Asia Theological Association (ATA)","accred.note":"ATA accreditation applies to the degree programs listed above; the scope and validity of accreditation are as stated in the official ATA accreditation documents.",
  "actions.consult":"Admissions Inquiry","actions.applyBth":"Apply for B.Th",
  "band.status":"Official student status registered by the main campus","band.mode":"Online courses + on-site training in Chiang Mai","band.adm":"B.Th Class of 2026 intake",
  "admissions.facts.startLabel":"Classes","admissions.facts.startValue":"Oct class in session · Nov class enrolling","admissions.facts.feeLabel":"Fee","admissions.facts.feeValue":"Please ask our admissions team","admissions.facts.modeLabel":"Mode","admissions.facts.modeValue":"Online + On-site","admissions.facts.statusLabel":"Student status","admissions.facts.statusValue":"Registered by the main campus",
  "admissions.consultBtn":"Quick inquiry — 30 sec","admissions.applyBtn":"Formal application",
  "admissions.path.title1":"New to AMAS?","admissions.path.title2":"Start with a simple conversation.","admissions.path.s1":"Quick inquiry","admissions.path.s1d":"Name + contact + city + what you'd like to know","admissions.path.s2":"Talk with admissions","admissions.path.s2d":"Confirm courses, student status, schedule and fit","admissions.path.s3":"Formal application","admissions.path.s3d":"Then complete the full faith and ministry form",
  "about.title":"AMAS Chiang Mai<br>Rooted in Scripture · Facing the World","about.body":"We provide Scripture-rooted, practice-oriented theological education that forms knowledge, character and ministry skills for faithful service in church, work and mission.","about.link":"Discover our vision and mission",
  "pillars.bible.title":"Biblical Foundation","pillars.bible.body":"Deep confidence in Scripture, careful interpretation and sound theological thinking.",
  "pillars.practice.title":"Practice Oriented","pillars.practice.body":"Connecting classroom learning with ministry, service and real-world questions.",
  "pillars.mission.title":"Mission Vision","pillars.mission.body":"A global, cross-cultural perspective shaped by the Great Commission.",
  "pillars.life.title":"Life Formation","pillars.life.body":"Spiritual life, character and faithful habits formed in community.",
  "stats.courses":"B.Th courses · 35 required + 13 electives","stats.flex.title":"Flexible Learning","stats.flex.body":"Online + in-person","stats.global.title":"Global Vision","stats.global.body":"Cross-cultural mission network","stats.team.title":"Pastoral Faculty","stats.team.body":"Mentors and teachers","stats.year":"B.Th Class of 2026 intake",
  "mission.aria":"Vision and mission","mission.title":"Education is not just completed.<br>It becomes faithful service.","mission.desc":"We place theology back into church, family, workplace and mission so knowledge, formation and action stay connected.",
  "mission.vision.0":"Raise pastors and missionaries equipped through the Word of God and the power of the Holy Spirit.","mission.vision.1":"Establish mission centers across Asian nations, equipped through the Word and the Spirit.","mission.vision.2":"Establish Bible-centered, practice-oriented seminaries in Asian nations, raising local pastors and workers.",
  "mission.items.0.title":"Rooted in Truth","mission.items.0.body":"Build reliable biblical interpretation and theological foundations.","mission.items.1.title":"Formed in Life","mission.items.1.body":"Grow through spiritual disciplines, community and character.","mission.items.2.title":"Trained in Practice","mission.items.2.body":"Translate learning into preaching, pastoral care and discipleship.","mission.items.3.title":"Sent in Mission","mission.items.3.body":"Share the gospel courageously and serve across cultures.",
  "courseCards.0.title":"Survey of the Four Gospels","courseCards.0.body":"The overall shape of the four Gospels, their witness to Christ, and reading them side by side.","courseCards.1.title":"Matthew","courseCards.1.body":"The message of the Kingdom: Christ the King and the way of discipleship.","courseCards.2.title":"Mark","courseCards.2.body":"Follow the Servant-King to the cross in the fast-moving Gospel.","courseCards.3.title":"Luke","courseCards.3.body":"The Saviour who seeks the lost and the gospel for all nations.","courseCards.4.title":"John","courseCards.4.body":"Who Jesus is and what he did, that you may have life in his name.","courseCards.5.title":"Acts","courseCards.5.body":"The gospel from Jerusalem to the ends of the earth through the early church.","courseCards.6.title":"Romans","courseCards.6.body":"A systematic study of justification by faith and the new life.","courseCards.7.title":"1 Corinthians","courseCards.7.body":"Church order, the theology of the cross and building community.","courseCards.8.title":"2 Corinthians","courseCards.8.body":"God's comfort and power in weakness, and the ministry of reconciliation.","courseCards.9.title":"Galatians","courseCards.9.body":"Holding fast to the gospel of grace alone and freedom in the Spirit.","courseCards.10.title":"Ephesians","courseCards.10.body":"The mystery of the church as Christ's body and the new life in him.","courseCards.11.title":"Philippians","courseCards.11.body":"Joy and humility with Christ as our treasure, even in hardship.","courseCards.12.title":"Colossians","courseCards.12.body":"The supremacy and fullness of Christ over every empty philosophy.","courseCards.13.title":"1–2 Thessalonians","courseCards.13.body":"Christ's return, resurrection and hope; staying watchful and enduring.","courseCards.14.title":"1 Timothy","courseCards.14.body":"Church order, leadership and guarding sound doctrine.","courseCards.15.title":"2 Timothy","courseCards.15.body":"Paul's final charge: finish faithfully and pass on the gospel.","courseCards.16.title":"Titus","courseCards.16.body":"Establishing healthy churches and lives that fit sound doctrine.","courseCards.17.title":"Philemon","courseCards.17.body":"How the gospel transforms relationships, in one short letter.","courseCards.18.title":"Hebrews","courseCards.18.body":"Christ the greater High Priest; hold fast the hope we confess.","courseCards.19.title":"James","courseCards.19.body":"Faith that works: wisdom, speech and everyday godliness.","courseCards.20.title":"1 Peter","courseCards.20.body":"A holy people in exile, hoping for glory through suffering.","courseCards.21.title":"2 Peter","courseCards.21.body":"Growing in true knowledge and guarding against false teachers.","courseCards.22.title":"1 John","courseCards.22.body":"Assurance of eternal life: walking in light, truth and love.","courseCards.23.title":"2 John","courseCards.23.body":"Love in the truth and beware of deceivers.","courseCards.24.title":"3 John","courseCards.24.body":"Hospitality, partnership and imitating what is good.","courseCards.25.title":"Jude","courseCards.25.body":"Contend for the faith once for all delivered to the saints.","courseCards.26.title":"Revelation","courseCards.26.body":"Apocalyptic literature, final hope and the victory of the church.","courseCards.27.title":"Genesis","courseCards.27.body":"Creation, fall and the beginnings of redemption.","courseCards.28.title":"Judges","courseCards.28.body":"God's faithful deliverance in an age when everyone did as they pleased.","courseCards.29.title":"Bible Survey","courseCards.29.body":"The structure, storyline and redemptive thread of the whole Bible.","courseCards.30.title":"Bible Geography","courseCards.30.body":"Reading the biblical narrative through its lands and places.","courseCards.31.title":"Bible Marking Method","courseCards.31.body":"Marking and inductive techniques for solid personal study.","courseCards.32.title":"Old Testament Typology of Redemption","courseCards.32.body":"A careful study of types and what they point to, within the text and the history of redemption.","courseCards.33.title":"Christian Traditions and Theological Thought","courseCards.33.body":"The major traditions, their common foundation, key differences and unity.","courseCards.34.title":"Systematic Theology for Laypeople","courseCards.34.body":"A doctrine overview that builds a framework of faith.","courseCards.35.title":"Core Tenets of Evangelical Theology","courseCards.35.body":"The central doctrines and convictions of evangelical faith.","courseCards.36.title":"Contextual Theology","courseCards.36.body":"Faithful biblical thinking and practice in Asian contexts.","courseCards.37.title":"Christian Education","courseCards.37.body":"Biblical principles for faith formation in church and home.","courseCards.38.title":"Reformed (Calvinist) & Evangelical Theology","courseCards.38.body":"Origins, commonalities and differences of the Reformed and evangelical traditions.","courseCards.39.title":"Christian Ethics","courseCards.39.body":"Responding to contemporary ethical issues with biblical principles.","courseCards.40.title":"Worldview","courseCards.40.body":"Discerning worldviews and building a biblical perspective.","courseCards.41.title":"Comparative Religion","courseCards.41.body":"Understanding major religions and the uniqueness of the gospel.","courseCards.42.title":"Understanding Islam","courseCards.42.body":"Islamic belief and sharing the gospel with Muslims.","courseCards.43.title":"Cults in China","courseCards.43.body":"Recognising heresies and holding to sound faith.","courseCards.44.title":"New Believer Ministry","courseCards.44.body":"Systematically grounding new believers and integrating them into church.","courseCards.45.title":"New Believer Curriculum","courseCards.45.body":"Writing and using discipleship materials for new believers.","courseCards.46.title":"Foundations of Christian Living","courseCards.46.body":"Practising faith, godliness and witness in daily life.","courseCards.47.title":"Living in Assurance","courseCards.47.body":"Assurance of salvation and a stable, hope-filled faith.","courseCards.48.title":"The Disciple's Life","courseCards.48.body":"Following Christ as a disciple with a steady rhythm of life.","courseCards.49.title":"Prayer & Devotional Life","courseCards.49.body":"Powerful prayer and a steady devotional rhythm.","courseCards.50.title":"Liturgics","courseCards.50.body":"The biblical meaning of worship and ordering a service.","courseCards.51.title":"Evangelism Methods","courseCards.51.body":"The message, methods and follow-up of sharing the gospel.","courseCards.52.title":"Vision and Mission","courseCards.52.body":"The church's mission, spiritual vision and direction for ministry.","courseCards.53.title":"Small Group Ministry","courseCards.53.body":"Building, leading and multiplying healthy small groups.","courseCards.54.title":"Spiritual Warfare","courseCards.54.body":"Biblical principles of spiritual warfare and the armour of God.","courseCards.55.title":"Inner Healing through God's Word","courseCards.55.body":"Scripture, prayer, identity, restored relationships and renewed life.","courseCards.56.title":"Homiletics","courseCards.56.body":"From exegesis to sermon form: faithful, clear preaching.","courseCards.57.title":"Preaching Practicum","courseCards.57.body":"Sharpening preaching through real pulpit practice.","courseCards.58.title":"Worship Leading","courseCards.58.body":"Principles and skills for leading congregational worship.","courseCards.59.title":"Pastoral Counselling","courseCards.59.body":"Listening, counselling and spiritual accompaniment.","courseCards.60.title":"Church Administration","courseCards.60.body":"Governance, team work and ministry planning in practice.","courseCards.61.title":"Sunday School Education","courseCards.61.body":"Philosophy and practice of Sunday school for children and youth.","courseCards.62.title":"Culture of Israel","courseCards.62.body":"The history and culture of Israel behind the biblical text.","courseCards.63.title":"World Church History","courseCards.63.body":"Two thousand years of the church and its spiritual heritage.","courseCards.64.title":"Chinese Church History and Faith Foundations","courseCards.64.body":"The history of the Chinese church, its inherited faith, and standing firm in context.","courseCards.65.title":"Greek","courseCards.65.body":"New Testament Greek basics for reading the original text.","courseCards.66.title":"Hebrew","courseCards.66.body":"Essentials of Old Testament Hebrew.","courseCards.67.title":"AI & Pastoral Practice","courseCards.67.body":"Using AI tools wisely for sermon prep, care and ministry management.",
  "courses.filters.nt":"New Testament Books","courses.filters.ot":"Old Testament Books","courses.filters.tools":"Languages & Tools",
  "courses.title":"Curriculum","courses.desc":"B.Th curriculum: 35 required and 13 elective courses, plus 11 practical trainings — credit-based, course by course; 100 credits to graduate.","courses.filterGroup":"Filter courses","courses.levelGroup":"Filter by degree level","courses.byLevel":"Degree","courses.note.all":"B.Th: 35 required courses · 96 credits, plus 13 electives and 11 practical trainings; 100 credits to graduate.","courses.note.bth":"B.Th: 35 required courses · 96 credits, plus 13 electives and 11 practical trainings; 100 credits to graduate.","courses.note.mdiv":"The M.Div curriculum and its per-course credits are still being finalised; no credits are shown yet.","courses.note.dmin":"The D.Min curriculum and its per-course credits are still being finalised; no credits are shown yet.","courses.note.none":"These courses are not yet assigned to a degree track.","courses.byCategory":"Category","courses.levels.all":"All levels","courses.levels.bth":"B.Th","courses.levels.mdiv":"M.Div","courses.levels.dmin":"D.Min","courses.levels.none":"Other courses","courses.credits":"{n} credits","courses.ctaNote":"For intake dates, length of study and entry requirements, please ask the admissions team.","courses.ctaAdmissions":"See admissions","courses.filters.all":"All","courses.filters.bible":"Bible Foundations & Study","courses.filters.theology":"Theology & Thought","courses.filters.ministry":"Practical Theology & Pastoral Care","courses.searchLabel":"Search courses by name or code","courses.searchPlaceholder":"Search by course name or code…","courses.searchClear":"Clear search","courses.noResult":"No course matches “{q}”. Try another keyword, or clear the search to see all.","courses.count":"{n} courses shown","courses.more":"Show all courses ({n} more)","courses.less":"Show fewer courses",
  "programs.title":"Programs","programs.desc":"Credit-based, course by course: from the B.Th to doctoral study, graduate on completing the required credits. The B.Th Class of 2026 intake is open — contact us to learn more.",
  "programs.degree.title":"Degree Programs","programs.degree.sub":"Credit-based study course by course; graduate on completing the required credits. Enrolment is verified by AMAS headquarters.","programs.equip.title":"Certificate & Equipping Programs","programs.equip.sub":"Short-term training for serving pastors and lay leaders",
  "programs.items.laycert.badge":"CERT","programs.items.laycert.name":"Lay Leader Course","programs.items.laycert.desc":"36 credits · a 10-day intensive every 3 months · complete on full credits","programs.items.pdip.badge":"DIP","programs.items.pdip.name":"Pastoral Training Diploma","programs.items.pdip.desc":"60 credits · online, course by course · certificate of completion","application.programs.laycert":"Lay Leader Course (Certificate)","application.programs.pdip":"Pastoral Training Diploma",
  "programs.items.bth.name":"Bachelor of Theology","programs.items.bth.desc":"Oct class in session · Nov class enrolling · 100 credits · course by course, online + in-person",
  "programs.items.gdip.name":"Master of Ministry Studies (G.Dip)","programs.items.gdip.desc":"course by course · bridges to the M.Div",
  "programs.items.mdiv.name":"Master of Divinity","programs.items.mdiv.desc":"course by course · full theological and pastoral equipping for vocational ministry",
  "programs.items.dmin.name":"Doctor of Ministry","programs.items.dmin.desc":"D.Min · research and practice, incl. dissertation",
  "programs.items.pastor.badge":"CE","programs.items.pastor.name":"Pastoral Continuing Education","programs.items.pastor.desc":"Ongoing equipping and renewal for serving pastors",
  "programs.items.preaching.badge":"PR","programs.items.preaching.name":"School of Preaching","programs.items.preaching.desc":"Intensive training from exegesis to proclamation",
  "programs.items.missionary.badge":"MI","programs.items.missionary.name":"Missionary Training","programs.items.missionary.desc":"Discerning the call and preparing for cross-cultural sending",
  "programs.note":"For intake schedules, duration and entry requirements of each program, apply online or contact the admissions team.",
  "nav.programs":"Programs",
  "digital.title":"Digital Campus","digital.desc":"The seminary is building its own learning platform, connecting courses, resources and community in one place.",
  "digital.items.0.title":"Remote Classroom","digital.items.0.body":"Current courses, live lectures and replays gathered into one entry point for continuous mobile learning.",
  "digital.items.1.title":"Library Resources","digital.items.1.body":"Notes, audio and research materials appear in both the library and course pages.",
  "digital.items.2.title":"Alumni Community","digital.items.2.body":"Discussion, intercession, mentor feedback and voice rooms connect learning with community life.",
  "digital.ai.cta":"Try the 3-Minute Quick Exploration","digital.ai.ctaNote":"The full faith-growth profile (12 ministry orientations, four layers measured separately) is built in the AMAS Seminary app.",
  "digital.app.web":"Open the Web App",
  "digital.ai.title":"Personalized Theology · AI Equipping","digital.ai.quote":"\u201cNot everyone needs to start from the same course.\u201d","digital.ai.body":"Through conversational assessment of your faith, Bible knowledge, theology, life and ministry context, AI builds your theological growth profile and designs a personal equipping path \u2014 continually re-evaluated and adjusted, until you are sent into real ministry.","digital.ai.f0":"Know you","digital.ai.f1":"Assess","digital.ai.f2":"Growth profile","digital.ai.f3":"Personal path","digital.ai.f4":"Keep adjusting","digital.items.3.title":"Course Trials","digital.items.3.body":"Sample selected free open courses before you enroll.","digital.items.4.title":"Study Pathways","digital.items.4.body":"See the ladder from certificate to doctoral studies at a glance.","digital.items.5.title":"Online Support","digital.items.5.body":"Announcements, Q&A and admissions help, right in your pocket.",
  "digital.note.label":"In development: ","digital.note.body":"The learning app is in internal testing; a download link will appear here at launch.",
  "admissions.title":"B.Th Class of 2026 Admissions","admissions.desc":"A flexible, practice-oriented theological pathway for learners committed to growth and service.","tuition.title":"Tuition & Learning Support","tuition.motto":"May everyone who is willing to be equipped find a way to keep learning.","tuition.mode":"Course by Course · Pay per Course",
  "tuition.p1":"AMAS charges per course, paid course by course. Students take courses at their own pace without bearing a whole semester's or year's fees at once — keeping study flexible and easing upfront financial pressure. For specific course fees, please contact our admissions team directly.",
  "tuition.p2":"We believe theological formation calls for real commitment from students, while the school, faculty and ministry team share the cost of teaching. Paying course fees faithfully is both a commitment to learning and a support to the teaching ministry.",
  "tuition.v1":"“For if the willingness is there, the gift is acceptable according to what one has, not according to what one does not have.”","tuition.v1ref":"— 2 Corinthians 8:12",
  "tuition.p3":"Therefore, financial difficulty should never keep anyone from theological formation. Students facing genuine hardship who are committed to serious study may speak with our admissions or academic staff. The school will review each situation individually and offer appropriate fee reduction, instalment plans or other learning support.",
  "tuition.p4":"Our principle is not simply to “lower tuition”, but to help everyone who truly wants to learn find a path to continue being equipped.",
  "tuition.v2":"“The one who is taught the word must share all good things with the one who teaches.”","tuition.v2ref":"— Galatians 6:6",
  "tuition.p5":"AMAS hopes to build a healthy learning culture: those who are able pay tuition faithfully; those in hardship receive help; and those with abundance may support other students through <a href=\"#giving\">giving</a>.",
  "tuition.ctaFee":"Course fees","tuition.ctaAid":"Apply for learning support",
  "tuition.pr.title":"Tuition Principles","tuition.pr.0":"Fees are charged per course — please ask admissions for details","tuition.pr.1":"Pay per course — no full-year payment required","tuition.pr.2":"Individual review and learning support available for financial hardship","tuition.pr.3":"No sincere seeker of formation is turned away merely for financial reasons","tuition.pr.4":"Specific reductions, instalments and support are arranged individually with the school",
  "life.title":"Learning never happens alone.","life.desc":"Classes, mentoring, groups, church ministry and everyday life all shape theological education.","life.items.0.title":"Mentoring","life.items.0.body":"Guidance for life, calling and discernment beyond the classroom.","life.items.0.p0":"Regular one-on-one accompaniment and prayer","life.items.0.p1":"Discernment of study direction and calling","life.items.0.p2":"A network of seasoned pastors walking alongside","life.items.1.title":"Group Learning","life.items.1.body":"Discussion, cases and mutual response deepen understanding.","life.items.1.p0":"Fixed study groups watching over one another","life.items.1.p1":"Course discussion, case sharing and response","life.items.1.p2":"Online fellowship across regions","life.items.2.title":"Ministry Practice","life.items.2.body":"Take learning into church, family, workplace and mission.","life.items.2.p0":"Serving roles alongside local churches","life.items.2.p1":"Practice in preaching, discipleship and visitation","life.items.2.p2":"On-site intensives and practicum weeks in Chiang Mai","life.items.3.title":"Worship & Devotion","life.items.3.body":"Rooted in worship and prayer — life before ministry.","life.items.3.p0":"Steady rhythms of devotion and prayer","life.items.3.p1":"Participation in worship and service","life.items.3.p2":"Godliness and character formed in community",
  "life.rhythm.title":"Weekly Rhythm","life.rhythm.0":"Online courses and reading","life.rhythm.1":"Group discussion and response","life.rhythm.2":"Discipleship and mentoring time","life.rhythm.3":"Church ministry and everyday practice",
  "resources.title":"Resources","resources.searchLabel":"Search resources","resources.searchPlaceholder":"Search resources…","resources.count":"{n} resources found","resources.items.0":"New Student Handbook","resources.items.1":"B.Th Curriculum Guide","resources.items.2":"Tuition & Learning Support","resources.items.3":"Online Application (Fast Track)","resources.items.4":"Application Form (Full Word Version)","resources.items.5":"Upload Your Completed Application","actions.upload":"Upload ↑","upload.name":"Name","upload.contact":"Contact (Email / WeChat / Phone)","upload.file":"Choose your completed form (Word or PDF)","upload.submit":"Upload & Submit","upload.note":"Your file goes directly to the admissions team's inbox; a confirmation page opens after submission.","upload.hint":"Word or PDF, up to {max} per file.","upload.badType":"That file type is not supported. Please upload the form as {types}. Everything you typed has been kept.","upload.tooBig":"The file is {size}, over the {max} limit. Please compress it or contact the admissions team directly. Everything you typed has been kept.","upload.popupBlocked":"Your browser blocked the confirmation page. Allow pop-ups for this site, then press Upload again. Everything you typed has been kept.","upload.pending":"Your form was handed to the upload channel. This page cannot confirm whether it arrived. Check the result on the confirmation page that just opened. If no confirmation page appeared, or it does not show success, come back here and try again, or contact the admissions team directly. Everything you typed has been kept.",
  "courses.filters.history":"History & Culture","training.0":"Bible read-through training (3 times) · 1 credits","training.1":"Scripture memorization training · 1 credits","training.2":"Family worship training · 1 credits","training.3":"Interpersonal relationship training · 1 credits","training.4":"Giving training · 1 credits","training.title":"Practical Training (11 Items)","training.note":"These 11 practical trainings are reviewed and recognised by the school; their credits count toward graduation.","verse.courses":"“Do your best to present yourself to God as one approved, a worker who does not need to be ashamed and who correctly handles the word of truth.”","verse.coursesRef":"— 2 Timothy 2:15","verse.adm":"“Come, follow me, and I will send you out to fish for people.”","verse.admRef":"— Matthew 4:19","verse.life":"“As iron sharpens iron, so one person sharpens another.”","verse.lifeRef":"— Proverbs 27:17","verse.digital":"“Your word is a lamp for my feet, a light on my path.”","verse.digitalRef":"— Psalm 119:105","verse.res":"“All Scripture is God-breathed and is useful for teaching, rebuking, correcting and training in righteousness.”","verse.resRef":"— 2 Timothy 3:16",
  "footer.desc":"Rooted in Scripture and prayer, equipping workers for the harvest fields of Asia. Our Chiang Mai campus and online classrooms serve the Chinese church and cross-cultural mission.","footer.c1":"Seminary","footer.c2":"Study","footer.c3":"Get Started",
  "faq.title":"Frequently Asked Questions","faq.items.0.q":"Can I apply without prior theological study?","faq.items.0.a":"Yes. We value willingness to learn, consistency and commitment to serious formation.","faq.items.1.q":"Are all classes online?","faq.items.1.a":"Learning is flexible: online coursework is combined with encouraged in-person discipleship, practice and community in Chiang Mai.","faq.items.2.q":"Who manages student status and degree completion?","faq.items.2.a":"Official student status is reviewed and established through AMAS according to school policies.","faq.items.3.q":"How do I begin?","faq.items.3.a":"Click Apply, submit basic information and your motivation, then admissions will contact you with next steps.",
  "giving.cta":"How to Take Part","giving.ctaNote":"Details are shared personally, one to one, by our team.",
  "giving.title":"Giving & Support","giving.verse":"“Each of you should give what you have decided in your heart to give, not reluctantly or under compulsion, for God loves a cheerful giver.”","giving.verseRef":"— 2 Corinthians 9:7","giving.desc":"Theological education is a shared ministry. Your giving helps committed students finish their training, and keeps the teaching and mission work moving forward.","giving.d1":"Student Aid","giving.d1b":"Help students in financial hardship complete their training","giving.d2":"Teaching Ministry","giving.d2b":"Support the faculty and curriculum development","giving.d3":"Missionary Training","giving.d3b":"Support workers preparing to be sent","giving.ok":"Received — may the Lord remember your gift!","giving.fail":"The server rejected this, so it did not go through. Please try again, or contact us directly.","giving.unsure":"We did not get a reply from the server, so we cannot confirm whether it arrived. Everything you typed is still here. Please contact us to check before sending again, so you do not send it twice.","giving.note":"Giving is entirely voluntary and is used for student aid, teaching and mission; you are welcome to ask how gifts are used at any time.","faq.items.4.q":"How can I support AMAS?","faq.items.4.a":"Pray for us, give toward student aid, teaching or missionary training (see the Giving section), or simply introduce AMAS to someone who should know about it.",
  "promo.tab":"Admissions 2026 Open","promo.title":"B.Th Class of 2026 — Now Enrolling","promo.desc":"Online + on-site in Chiang Mai · pay per course · the October class is in session and the November class is now enrolling. Curious? Our admissions assistant is here to help.","promo.ask":"Ask Now","promo.apply":"Apply","admissions.countdown":"October class in session · November class now enrolling","admissions.started":"October class in session · November class now enrolling","actions.copy":"Copy","toast.copied":"Copied","faq.ask.title":"Still have questions?","faq.ask.desc":"Our AI assistant is available anytime — or leave a message for the admissions team and we will reply soon.","faq.ask.ai":"Ask the AI assistant","faq.ask.leave":"Leave a message",
  "contact.title":"Want to know more?","contact.desc":"Leave your question and preferred contact information, and our team will follow up.","contact.locationLabel":"Location","contact.studyLabel":"Study","contact.studyValue":"Online + In-person","contact.emailLabel":"Email","contact.phoneLabel":"Phone (Thailand)","contact.phoneCNLabel":"Phone (China)","contact.lineLabel":"Line","contact.wechatLabel":"WeChat",
  "form.name":"Name","form.contact":"Email / Line / WeChat","form.message":"Your question","form.send":"Send Inquiry",
  "form.okDemo":"Received. This demo stores the inquiry in your browser.","form.ok":"Received. We will follow up using the contact details you provided.","form.error":"The server rejected this submission, so it did not go through. Please try again, or contact us directly.","form.unsure":"We did not get a reply from the server, so we cannot confirm whether it arrived. Everything you typed is still here. Please contact us to check before submitting again, so you do not send it twice.",
  "video.title":"Seminary Introduction","video.placeholder":"The video player is ready. Connect a YouTube, Vimeo, or local MP4 URL when available.",
  "application.title":"Admission Application","application.hint":"This form follows the head-office admission form. Fields marked optional can be left blank; our admissions team will follow up with you.","application.pleaseSelect":"Please select",
  "application.fields.nameZh":"Name (Chinese)","application.fields.nameEn":"Name (English)","application.fields.gender":"Gender","application.fields.birth":"Date of Birth","application.fields.nationality":"Nationality","application.fields.language":"Primary Language","application.fields.phone":"Mobile","application.fields.email":"Email / QQ / WeChat","application.fields.city":"Home Address",
  "application.fields.church":"Current Church","application.fields.churchType":"Church Type","application.fields.conversion":"Conversion Date (approx.)","application.fields.baptism":"Baptism Date (approx.)","application.fields.role":"Current Ministry / Role","application.fields.referrer":"Referrer & Phone",
  "application.fields.program":"Program Applying For","application.fields.eduLevel":"Highest Education","application.fields.eduSchool":"School Graduated (optional)","application.edu.secondary":"High school or below","application.edu.college":"Associate / College","application.edu.bachelor":"Bachelor's degree","application.edu.master":"Master's or above","application.fields.mode":"Preferred Study Mode","application.fields.gifts":"Spiritual Gifts (optional)","application.fields.motivation":"About Yourself & Testimony","application.ph.motivation":"You can start from these four points. Length does not matter - honest words matter more than polished ones:\n1. How did you come to faith? Was there a turning point?\n2. What service are you involved in at your church or on the field now?\n3. Why do you want theological training at this stage?\n4. How do you hope to serve God and people afterwards?",
  "application.genders.male":"Male","application.genders.female":"Female",
  "application.languages.mandarin":"Mandarin","application.languages.cantonese":"Cantonese","application.languages.other":"Other",
  "application.churchTypes.tspm":"TSPM church","application.churchTypes.house":"House church","application.churchTypes.other":"Other",
  "application.programs.bth":"Bachelor of Theology B.Th (2026 first intake)","application.programs.gdip":"Master of Ministry Studies G.Dip","application.programs.mdiv":"Master of Divinity M.DIV","application.programs.dmin":"Doctor of Ministry / Missiology D.MIN / D.MISS","application.programs.pastor":"Pastoral Continuing Education","application.programs.preaching":"School of Preaching","application.programs.missionary":"Missionary Training",
  "application.modes.online":"Mainly online","application.modes.onsite":"Mainly in-person","application.modes.hybrid":"Online + in-person",
  "application.consent":"I confirm the information above is accurate and agree to be contacted regarding admissions.","application.back":"Back","application.next":"Next","application.submit":"Submit Application",
  "application.okDemo":"Application saved locally for demo. Connect a backend/database for production.","application.ok":"Application sent. Our admissions team will contact you soon.","application.error":"The server rejected this submission (the details may not meet requirements), so it did not go through. Please check what you entered and retry, or reach us with the contact details below.","application.unsure":"We did not get a reply from the server, so we cannot confirm whether your application arrived. Everything you filled in is still here and this window stays open. Please check with the admissions team using the contact details below before submitting again, so you do not send the same application twice.","application.timeout":"Timed out waiting for the server, so we cannot confirm whether your application arrived. Everything you filled in is still here and this window stays open. Please check with the admissions team using the contact details below before submitting again, so you do not send the same application twice.",
  "application.stepOf":"Step {n} of 4",
  "review.fullName":"Name (Chinese)","review.englishName":"Name (English)","review.gender":"Gender","review.birth":"Date of Birth","review.nationality":"Nationality","review.language":"Language","review.phone":"Mobile","review.email":"Email / QQ / WeChat","review.location":"Address","review.church":"Church","review.churchType":"Church Type","review.conversionDate":"Conversion","review.baptismDate":"Baptism","review.role":"Ministry / Role","review.referrer":"Referrer","review.program":"Program","review.eduLevel":"Highest Education","review.eduSchool":"School","review.mode":"Study Mode","review.gifts":"Gifts","review.motivation":"About Yourself & Testimony",
  "application.fields.phoneFixed":"Landline (optional)","application.fields.churchPhone":"Church Phone (optional)","application.fields.family":"Family Members (optional)","application.fields.familyStatus":"Family Situation (optional)","application.fields.health":"Health (optional)","application.fields.personality":"Personality (optional)","application.fields.eduRows":"Education, highest first (optional)","application.fields.workRows":"Work / Ministry History (optional)","application.fields.vision":"Vision (optional)","application.programs.dip":"Diploma (DIP)","application.ph.school":"School","application.ph.city":"City","application.ph.start":"Start (YYYY-MM)","application.ph.end":"End (YYYY-MM)","application.ph.degree":"Degree / Diploma","application.ph.org":"Church / Organization","application.ph.from":"From (YYYY-MM)","application.ph.to":"To (YYYY-MM)","application.ph.title":"Position","application.ph.rel":"Relation","application.ph.name":"Name","application.ph.birth":"Born (YYYY-MM)","application.ph.faith":"Faith","review.phone_fixed":"Landline","review.phone_church":"Church Phone","review.family":"Family Members","review.family_status":"Family Situation","review.health":"Health","review.personality":"Personality","review.edu":"Education","review.work":"Work / Ministry","review.vision":"Vision",
  "board.aria":"Live class and announcements","board.live":"LIVE CLASS","board.guest":"Guests welcome","board.join":"Join the live class","board.id":"Meeting ID","board.pw":"Passcode","board.video":"COURSE INTRO · ORIENTATION","board.yt":"Watch on YouTube","board.cn":"Watch (China)","board.ann":"ANNOUNCEMENTS"
 },
 ko: {
  /* 学士班 B.Th 课程（2026-11-27 Enos：按 mdiv课程设置.docx 统一；数据源 scripts/data/bth-curriculum.json） */
  "bthCourse.0.title":"새신자 사역","bthCourse.0.body":"체계적으로 새신자를 신앙에 뿌리내리고 교회에 정착시킵니다.","bthCourse.1.title":"새신자 교육 교재","bthCourse.1.body":"새신자 양육 교재의 작성과 활용 실무입니다.","bthCourse.2.title":"예배학","bthCourse.2.body":"예배의 성경적 의미와 예배 순서 구성을 배웁니다.","bthCourse.3.title":"말씀 치유","bthCourse.3.body":"말씀 선포와 중보, 병든 자 돌봄을 배웁니다.","bthCourse.4.title":"평신도 양육(확신)","bthCourse.4.body":"구원의 확신을 세우고 견고하고 소망 있는 신앙을 삽니다.","bthCourse.5.title":"평신도 양육(제자)","bthCourse.5.body":"제자로서 그리스도를 따르며 안정된 삶의 리듬을 세웁니다.","bthCourse.6.title":"설교학","bthCourse.6.body":"해석에서 메시지 구성까지 충실하고 명료한 설교를 배웁니다.","bthCourse.7.title":"전도","bthCourse.7.body":"복음의 메시지와 방법, 상담과 후속 양육을 익힙니다.","bthCourse.8.title":"소그룹","bthCourse.8.body":"건강한 소그룹을 세우고 인도하며 배가합니다.","bthCourse.9.title":"성경 종합 개관","bthCourse.9.body":"성경 전체의 구조와 흐름, 구속의 주선을 개관합니다.","bthCourse.10.title":"로마서","bthCourse.10.body":"이신칭의의 복음 개요와 새 생명의 길을 체계적으로 연구합니다.","bthCourse.11.title":"조직신학 1","bthCourse.11.body":"조직신학 첫째 부분: 전체 교리의 틀을 세우고 신앙의 기초를 다집니다.","bthCourse.12.title":"1일 내적 치유","bthCourse.12.body":"하루 집중 과정: 진리와 성령 안에서 내적 치유를 이해하고 경험합니다.","bthCourse.13.title":"사도행전","bthCourse.13.body":"초대교회를 따라 예루살렘에서 땅끝까지 복음의 확장을 봅니다.","bthCourse.14.title":"설교 실습 1","bthCourse.14.body":"실제 강단 훈련으로 설교 역량을 다듬습니다.","bthCourse.15.title":"조직신학 2","bthCourse.15.body":"조직신학 둘째 부분: 첫째 부분을 바탕으로 주요 교리를 더 깊이 다룹니다.","bthCourse.16.title":"마태복음","bthCourse.16.body":"천국의 메시지와 왕 되신 그리스도, 제자의 길을 연구합니다.","bthCourse.17.title":"이스라엘 문화","bthCourse.17.body":"성경 배경이 되는 이스라엘의 역사와 문화를 배웁니다.","bthCourse.18.title":"헬라어","bthCourse.18.body":"신약 헬라어 기초를 배워 원문을 읽습니다.","bthCourse.19.title":"요한복음","bthCourse.19.body":"예수의 정체와 사역을 알고 그 이름을 믿어 생명을 얻습니다.","bthCourse.20.title":"세계 교회사","bthCourse.20.body":"2천 년 교회의 여정과 영적 유산을 개관합니다.","bthCourse.21.title":"찬양 인도법","bthCourse.21.body":"회중 찬양과 예배 인도의 원리와 기술을 배웁니다.","bthCourse.22.title":"고린도전서","bthCourse.22.body":"교회 질서, 십자가 신학, 공동체 세움을 연구합니다.","bthCourse.23.title":"설교 실습 2","bthCourse.23.body":"설교 실습 1에 이어 강단 훈련을 계속하며 설교 역량을 다듬습니다.","bthCourse.24.title":"내적 치유","bthCourse.24.body":"진리와 성령 안에서 내면의 상처를 치유하고 자유를 얻습니다.","bthCourse.25.title":"히브리서","bthCourse.25.body":"더 나은 대제사장 그리스도를 바라보며 소망을 굳게 잡습니다.","bthCourse.26.title":"목회 상담","bthCourse.26.body":"경청과 상담, 영적 동행의 기본을 배웁니다.","bthCourse.27.title":"중국 교회사","bthCourse.27.body":"복음의 중국 전래와 중국 교회의 성장 과정을 돌아봅니다.","bthCourse.28.title":"에베소서","bthCourse.28.body":"그리스도의 몸인 교회의 비밀과 그 안의 새 삶을 배웁니다.","bthCourse.29.title":"교회 운영","bthCourse.29.body":"치리와 동역, 사역 기획까지 교회 운영 실무입니다.","bthCourse.30.title":"조직신학 3","bthCourse.30.body":"조직신학 셋째 부분: 주요 교리 학습을 마무리하고 사역에 적용합니다.","bthCourse.31.title":"히브리어 기초","bthCourse.31.body":"구약 히브리어 입문 요소를 익힙니다.","bthCourse.32.title":"인공지능과 목회 실천","bthCourse.32.body":"AI 도구를 설교 준비, 목양, 사역 관리에 지혜롭게 활용합니다.","bthCourse.33.title":"요한계시록","bthCourse.33.body":"묵시문학을 통해 종말의 소망과 교회의 승리를 배웁니다.","bthCourse.34.title":"영적 전쟁","bthCourse.34.body":"영적 전쟁의 성경 원리와 하나님의 전신갑주를 배웁니다.","bthCourse.35.title":"창세기","bthCourse.35.body":"창조와 타락, 구속의 시작을 배웁니다.","bthCourse.36.title":"레위기","bthCourse.36.body":"거룩하신 하나님, 제사와 속죄, 거룩한 삶으로의 부르심을 배웁니다.","bthCourse.37.title":"기독교 윤리","bthCourse.37.body":"성경 원리로 현대 윤리 문제에 응답합니다.","bthCourse.38.title":"어린이 교육","bthCourse.38.body":"어린이 신앙 교육의 이념과 실무입니다.","bthCourse.39.title":"종교 비교","bthCourse.39.body":"주요 종교를 이해하고 복음의 독특성을 붙듭니다.","bthCourse.40.title":"이슬람 이해","bthCourse.40.body":"이슬람 신앙을 이해하고 무슬림에게 복음을 전합니다.","bthCourse.41.title":"3인 교회","bthCourse.41.body":"세 사람을 단위로 서로 돌보며 제자를 세우는 작은 교회 모델입니다.","bthCourse.42.title":"성경 지리","bthCourse.42.body":"지리적 배경을 통해 성경 이야기를 읽습니다.","bthCourse.43.title":"세계관 이해","bthCourse.43.body":"다양한 세계관을 분별하고 성경적 안목을 세웁니다.","bthCourse.44.title":"목회 성공과 실패 사례","bthCourse.44.body":"실제 목회 사례에서 성공의 경험과 실패의 교훈을 배웁니다.","bthCourse.45.title":"리더십","bthCourse.45.body":"영적 지도자의 품성과 비전, 팀을 이끄는 능력을 배웁니다.","bthCourse.46.title":"중국의 이단","bthCourse.46.body":"이단을 분별하고 순수한 신앙을 지킵니다.","bthCourse.47.title":"능력 기도","bthCourse.47.body":"믿음으로 성령의 능력을 의지하는 기도와 중보를 배웁니다.","courses.cat.practical":"실천신학","courses.cat.biblical":"성경신학","courses.cat.systematic":"조직신학","courses.cat.historical":"역사신학","courses.cat.language":"언어","courses.cat.other":"기타","courses.kind.required":"필수","courses.kind.elective":"선택","training.5":"설교 작성 훈련(100편 / 600쪽 이상) · 3학점","training.6":"기도 훈련(매일 1시간, 100일 1학점) · 1–3학점","training.7":"전도 훈련(5명 전도 1학점) · 1–3학점","training.8":"Q.T 훈련(100일 1학점) · 1–3학점","training.9":"새벽기도 훈련(100일 1학점) · 1–3학점","training.10":"교회 개척 훈련 · 3학점",
  "chat.open":"온라인 상담 열기","chat.title":"입학 상담 도우미","chat.subtitle":"즉시 답변 · 입학처에 메시지 남기기 가능","chat.placeholder":"질문을 입력하세요…","chat.send":"보내기","chat.note":"자동 응답은 본 사이트 정보를 기반으로 하며, 메시지는 입학 담당자에게 전달됩니다.",
  "chat.greeting":"평안하세요! 아시아선교신학교(AMAS) 입학 상담 도우미입니다. 지원 방법, 등록금, 과정 등에 대해 답해 드리며, 입학 담당자에게 직접 메시지를 남기실 수도 있습니다. 무엇이 궁금하신가요?","chat.timeout":"이번에는 응답을 받지 못했습니다. 네트워크가 느릴 수 있습니다. 질문은 입력창에 그대로 돌려놓았으니 다시 시도해 보세요. 입학 담당자에게 메시지를 남기셔도 됩니다.","chat.retry":"다시 시도","chat.fallback":"이 질문에는 정확한 답을 드리기 어렵습니다. 입학 담당자에게 메시지를 남겨 주시면 빠르게 회신해 드리겠습니다.",
  "chat.chips.apply":"어떻게 지원하나요?","chat.chips.tuition":"등록금은 얼마인가요?","chat.chips.courses":"어떤 과목이 있나요?","chat.chips.mode":"수업은 어떻게 진행되나요?","chat.chips.leave":"입학처에 메시지 남기기",
  "chat.chips.human":"상담원 연결","chat.human.intro":"네, 아래 방법으로 입학 담당자에게 직접 연락하실 수 있습니다(보통 당일 회신):","chat.human.wechat":"WeChat {id} · 눌러서 복사","chat.human.line":"Line {id} · 눌러서 복사","chat.human.note":"친구 추가 시 \u201cAMAS 문의\u201d라고 남겨 주세요. 연락이 어려우시면 여기에 메시지를 남기셔도 됩니다.",
  "chat.kb.apply":"「입학 지원」을 눌러 온라인 지원서를 작성하세요(약 3분). 제출 후 입학 담당자가 연락드려 다음 단계를 안내합니다. 자료실에서 Word 지원서 전체 양식을 내려받을 수도 있습니다.",
  "chat.kb.tuition":"등록금은 과목별 수강·과목별 납부 방식입니다. 구체적인 금액은 입학 담당자에게 직접 문의해 주세요. 경제적으로 어려운 학생은 감면·분납 등 학업 지원을 신청할 수 있습니다.","chat.kb.tuitionBtn":"등록금과 지원 안내",
  "chat.kb.courses":"신학사(B.Th) 과정은 필수 35과목(96학점)으로 실천신학·성경신학·조직신학·역사신학·언어를 다루며, 선택 13과목과 학교가 확인하는 실천 훈련 11항목이 있습니다. 학점제·과목별 수강, 졸업 100학점. 석사·박사 과정은 아직 공개하지 않습니다. 입학처로 문의해 주세요.","chat.kb.coursesBtn":"과목 살펴보기",
  "chat.kb.programs":"학위 과정은 학점제·과목별 수강: 신학사(B.Th, 졸업 100학점)·목회연구석사(G.Dip)·목회학석사(M.Div)·목회학박사(D.Min). 2026학년도 B.Th는 10월에 개강했으며 현재도 모집 중입니다. 석사·박사 학점은 아직 공개하지 않으며, 자격·훈련 과정은 현재 지원을 받지 않습니다. 필요하시면 입학처로 문의해 주세요.","chat.kb.programsBtn":"과정 안내 보기",
  "chat.kb.mode":"온라인 + 오프라인 유연 학습: 온라인 수업을 중심으로 치앙마이 현장 제자훈련과 실습 참여를 권장합니다. 2026학년도 B.Th는 2026년 10월에 개강했으며 현재도 지원할 수 있습니다.",
  "chat.kb.contact":"다음 연락처로 문의하실 수 있습니다:","chat.kb.contactEmpty":"연락처는 곧 공개됩니다. 지금은 이곳에 메시지를 남기시거나 페이지 하단의 문의 양식을 이용해 주세요.",
  "chat.kb.location":"본교 치앙마이 분원은 태국 치앙마이(Chiang Mai)에 있으며, 온라인 학습도 함께 제공합니다.",
  "chat.kb.video":"학교 소개 영상을 준비했습니다. 클릭하여 시청하세요.",
  "chat.leave.askName":"네, 전달해 드리겠습니다. 성함이 어떻게 되시나요?","chat.leave.askContact":"연락처를 남겨 주세요(위챗 / 이메일 / 전화 모두 가능):","chat.leave.askContent":"입학 담당자에게 전할 내용을 입력해 주세요:",
  "chat.leave.done":"메시지가 전송되었습니다. 입학 담당자가 곧 회신드리겠습니다. 다른 질문이 있으신가요?","chat.leave.doneDemo":"메시지가 저장되었습니다(현재 데모 모드). 다른 질문이 있으신가요?","chat.leave.fail":"죄송합니다. 서버가 이 메시지를 거부하여 전송되지 않았습니다. 내용은 그대로 남아 있으니 다시 보내실 수 있습니다.","chat.leave.unsure":"서버 응답을 받지 못해 이 메시지가 전달되었는지 확인할 수 없습니다. 내용은 그대로 남아 있어 다시 보낼 수 있지만, 이미 전달되었다면 같은 내용이 두 번 전달됩니다.","chat.leave.resend":"이 메시지 다시 보내기","chat.leave.useForm":"지원서 양식 사용",
  "brand.sub":"아시아선교신학교 · 치앙마이 분원","brand.zoom":"학교 문장 크게 보기","brand.sealSub":"AMAS 아시아선교신학교 · 태국",
  "announce.brand":"AMAS 아시아선교신학교 · 치앙마이 분원","announce.verse":"“내가 누구를 보내며 누가 우리를 위하여 갈꼬” “내가 여기 있나이다 나를 보내소서” — 이사야 6:8","announce.moto":"오늘의 제자를 세우고 · 내일의 사역자를 보냅니다","announce.hot":"2026학년도 신학사 B.Th 신입생 모집","announce.link":"모집 안내 보기 →",
  "nav.home":"홈","nav.about":"학교 소개","nav.courses":"교육 과정","nav.admissions":"입학 안내","nav.tuition":"등록금·지원","nav.life":"학교 생활","nav.resources":"자료실","nav.contact":"문의하기",
  "actions.apply":"입학 지원","actions.login":"로그인","actions.video":"소개 영상 보기","actions.applyNow":"바로 지원하기","actions.download":"다운로드 ↓","actions.view":"보기 →","actions.fill":"작성 →","actions.skip":"본문 바로가기","actions.backToTop":"↑ 맨 위로","actions.close":"닫기","actions.sending":"제출 중…",
  "a11y.themeToNight":"야간 모드로 전환","a11y.themeToDay":"주간 모드로 전환","a11y.themeNight":"야간 모드","a11y.themeDay":"주간 모드","a11y.langSwitch":"언어 전환(현재 한국어)","a11y.announcePause":"공지 스크롤 일시정지","a11y.announceResume":"공지 스크롤 재생","a11y.openMenu":"메뉴 열기","a11y.closeMenu":"메뉴 닫기",
  "toast.themeNight":"야간 모드로 전환되었습니다","toast.themeDay":"주간 모드로 전환되었습니다","toast.applied":"지원서가 전송되었습니다","toast.appliedDemo":"지원서가 제출되었습니다(데모)","toast.inquiry":"문의가 전송되었습니다","toast.inquiryDemo":"문의가 제출되었습니다(데모)","toast.failed":"제출 실패. 잠시 후 다시 시도해 주세요","toast.timeout":"응답 시간 초과 — 창 안의 안내를 확인해 주세요","toast.downloaded":"샘플 파일이 다운로드되었습니다","resources.unavailable":"「{name}」은(는) 지금 내려받을 수 없습니다","resources.notReady":"「{name}」의 정식 파일이 아직 준비되지 않았습니다","resources.unavailableHint":"입학 담당자에게 직접 요청하시거나, 온라인 지원을 먼저 제출해 주시면 연락드리겠습니다.","resources.checking":"\u300c{name}\u300d 확인 중\u2026","resources.timeout":"\u300c{name}\u300d 확인 시간 초과","resources.timeoutHint":"네트워크가 느린 것 같습니다. 파일이 없다는 뜻은 아닙니다. 다시 시도해 보시고, 계속 실패하면 입학 담당자에게 문의해 주세요.","resources.retry":"다시 시도","resources.contactLink":"입학 담당자 문의","resources.applyLink":"온라인 지원",
  "meta.credits":"{n}학점","hero.title":"아시아선교신학교","hero.sub":"ASIA MISSIONARY ASSOCIATION SEMINARY","hero.verse":"그러므로 너희는 가서 모든 민족을 제자로 삼으라.","hero.verseRef":"— 마태복음 28:19",
  "hero.ai.title":"맞춤 신학 · 3분 만에 나의 신앙 성장 상태 보기","hero.ai.sub":"10문항 · 5가지 초기 지표 · 다음 한 걸음 · 전체 프로필은 「AMAS 신학교」 앱에서","hero.ai.go":"바로 탐색 →",
  "herometa.program":"과정","herometa.programVal":"신학사 B.Th","herometa.startVal":"10월반 개강\n11월반 모집 중","herometa.start":"2026학년도","herometa.mode":"학습","herometa.modeVal":"온라인 + 오프라인",
  "accred.more":"인증 상세 보기 →","accred.title":"학술 인증","accred.intro":"AMAS의 다음 학위 과정은 Asia Theological Association(ATA)의 인증 평가를 통과했습니다.","accred.bthName":"신학사 Bachelor of Theology (B.Th.)","accred.mdivName":"목회학석사 Master of Divinity (M.Div.)","accred.dminName":"목회학박사 Doctor of Ministry (D.Min.)","accred.bthNote":"Asia Theological Association (ATA) 인증","accred.note":"ATA 인증은 위에 명시된 학위 과정에 적용되며, 인증 범위와 유효 기간은 ATA가 발급한 인증 문서를 기준으로 합니다.",
  "actions.consult":"입학 상담","actions.applyBth":"신학사 B.Th 지원",
  "band.status":"본교 심사를 거쳐 정식 학적 등록","band.mode":"온라인 수업 + 치앙마이 현장 훈련","band.adm":"2026학년도 신학사 B.Th 모집",
  "admissions.facts.startLabel":"개강","admissions.facts.startValue":"10월반 개강 · 11월반 모집 중","admissions.facts.feeLabel":"등록금","admissions.facts.feeValue":"입학처에 문의해 주세요","admissions.facts.modeLabel":"방식","admissions.facts.modeValue":"온라인 + 오프라인","admissions.facts.statusLabel":"학적","admissions.facts.statusValue":"본교 심사 후 등록",
  "admissions.consultBtn":"먼저 상담하기 (30초)","admissions.applyBtn":"정식 지원",
  "admissions.path.title1":"AMAS가 처음이신가요?","admissions.path.title2":"가벼운 상담부터 시작하세요.","admissions.path.s1":"빠른 상담","admissions.path.s1d":"이름 + 연락처 + 도시 + 궁금한 점","admissions.path.s2":"입학 담당자 상담","admissions.path.s2d":"과정·학적·일정·적합성 확인","admissions.path.s3":"정식 지원","admissions.path.s3d":"신앙 및 사역 정보를 포함한 지원서 작성",
  "about.title":"AMAS 아시아선교신학교<br>성경에 뿌리내리고 · 세계를 향하여","about.body":"우리는 성경 진리를 기초로 타문화 비전과 실천 훈련을 결합하여, 학생들을 신실한 전도자·목회자·선교사로 세우고, 교회와 세상 속에서 복음을 살아내며 하나님 나라를 증거하도록 돕습니다.","about.link":"우리의 비전과 사명 보기",
  "pillars.bible.title":"성경 중심","pillars.bible.body":"성경의 권위를 붙들고 진리의 기초를 깊게 하여 견고한 신학적 사고와 영적 통찰을 기릅니다.",
  "pillars.practice.title":"실천 지향","pillars.practice.body":"이론과 실천을 함께 강조하며, 강의실과 사역 현장을 연결하여 실제로 쓰이는 섬김의 능력을 갖춥니다.",
  "pillars.mission.title":"선교 비전","pillars.mission.body":"온 세계를 바라보며 타문화 사역을 준비하고 대위임령의 부르심에 응답합니다.",
  "pillars.life.title":"영성 훈련","pillars.life.body":"영적 생명과 인격의 성숙을 중시하여 하나님의 마음에 합한 일꾼으로 자랍니다.",
  "stats.courses":"신학사 과목 · 필수 35 + 선택 13","stats.flex.title":"유연한 학습","stats.flex.body":"온·오프라인 병행 학습","stats.global.title":"글로벌 시야","stats.global.body":"타문화 학습과 선교 네트워크","stats.team.title":"목회자 교수진","stats.team.body":"경륜 있는 목회자·교사의 동행","stats.year":"2026학년도 신학사 B.Th 모집 시작",
  "mission.aria":"비전과 사명","mission.title":"과정을 마치는 것이 아니라<br>섬김을 위해 준비됩니다.","mission.desc":"신학 교육을 실제 교회·가정·일터·선교 현장으로 되돌려 지식과 삶과 행동이 서로 연결되게 합니다.",
  "mission.vision.0":"하나님의 말씀과 성령의 능력으로 준비된 목회자와 선교사를 세운다.","mission.vision.1":"아시아 각국에 말씀과 성령의 능력으로 준비된 선교 센터를 세운다.","mission.vision.2":"아시아 각국에 성경과 실천을 중시하는 신학교를 세워 현지 목회자와 일꾼을 양성한다.",
  "mission.items.0.title":"진리에 뿌리내림","mission.items.0.body":"신뢰할 수 있는 성경 해석과 신학의 기초를 세웁니다.","mission.items.1.title":"생명의 빚어짐","mission.items.1.body":"영성 훈련·공동체 관계·인격 성장이 중심입니다.","mission.items.2.title":"실천 훈련","mission.items.2.body":"배운 것을 설교·목양·제자훈련·섬김의 능력으로 전환합니다.","mission.items.3.title":"사명에 응답","mission.items.3.body":"담대히 복음을 전하며 타문화 선교의 시야와 능력을 갖춥니다.",
  "courseCards.0.title":"사복음서 개론","courseCards.0.body":"사복음서의 전체 흐름과 그리스도에 대한 증언을 살피고 비교하며 읽습니다.","courseCards.1.title":"마태복음","courseCards.1.body":"천국의 메시지와 왕 되신 그리스도, 제자의 길을 연구합니다.","courseCards.2.title":"마가복음","courseCards.2.body":"종 되신 그리스도의 발자취와 십자가의 길을 따릅니다.","courseCards.3.title":"누가복음","courseCards.3.body":"잃은 자를 찾으시는 구주와 만민을 위한 복음을 배웁니다.","courseCards.4.title":"요한복음","courseCards.4.body":"예수의 정체와 사역을 알고 그 이름을 믿어 생명을 얻습니다.","courseCards.5.title":"사도행전","courseCards.5.body":"초대교회를 따라 예루살렘에서 땅끝까지 복음의 확장을 봅니다.","courseCards.6.title":"로마서","courseCards.6.body":"이신칭의의 복음 개요와 새 생명의 길을 체계적으로 연구합니다.","courseCards.7.title":"고린도전서","courseCards.7.body":"교회 질서, 십자가 신학, 공동체 세움을 연구합니다.","courseCards.8.title":"고린도후서","courseCards.8.body":"약함 속에서 하나님의 위로와 능력, 사역자의 직분을 배웁니다.","courseCards.9.title":"갈라디아서","courseCards.9.body":"오직 은혜의 복음을 지키며 성령 안의 자유를 삽니다.","courseCards.10.title":"에베소서","courseCards.10.body":"그리스도의 몸인 교회의 비밀과 그 안의 새 삶을 배웁니다.","courseCards.11.title":"빌립보서","courseCards.11.body":"환난 중에도 그리스도를 보배로 삼는 기쁨과 겸손을 배웁니다.","courseCards.12.title":"골로새서","courseCards.12.body":"모든 헛된 철학을 이기는 그리스도의 탁월함과 충만을 배웁니다.","courseCards.13.title":"데살로니가전후서","courseCards.13.body":"주의 재림과 부활, 소망 가운데 깨어 인내하는 삶을 배웁니다.","courseCards.14.title":"디모데전서","courseCards.14.body":"교회의 치리와 직분, 바른 교리의 보전을 배웁니다.","courseCards.15.title":"디모데후서","courseCards.15.body":"바울의 유언에서 끝까지 충성하고 복음을 전수함을 배웁니다.","courseCards.16.title":"디도서","courseCards.16.body":"건강한 교회와 바른 교리에 합당한 삶을 세웁니다.","courseCards.17.title":"빌레몬서","courseCards.17.body":"짧은 편지 속에서 복음이 관계를 새롭게 함을 봅니다.","courseCards.18.title":"히브리서","courseCards.18.body":"더 나은 대제사장 그리스도를 바라보며 소망을 굳게 잡습니다.","courseCards.19.title":"야고보서","courseCards.19.body":"행함 있는 믿음: 지혜, 말, 일상의 경건을 훈련합니다.","courseCards.20.title":"베드로전서","courseCards.20.body":"나그네 된 거룩한 백성으로 고난 중에 영광을 소망합니다.","courseCards.21.title":"베드로후서","courseCards.21.body":"참 지식에서 자라며 거짓 교사를 경계합니다.","courseCards.22.title":"요한일서","courseCards.22.body":"빛과 진리와 사랑 안에서 영생의 확신을 얻습니다.","courseCards.23.title":"요한이서","courseCards.23.body":"진리 안에서 사랑하며 미혹하는 가르침을 경계합니다.","courseCards.24.title":"요한삼서","courseCards.24.body":"영접과 동역, 선한 본을 따름을 배웁니다.","courseCards.25.title":"유다서","courseCards.25.body":"단번에 성도에게 주신 믿음의 도를 위해 힘써 싸웁니다.","courseCards.26.title":"요한계시록","courseCards.26.body":"묵시문학을 통해 종말의 소망과 교회의 승리를 배웁니다.","courseCards.27.title":"창세기","courseCards.27.body":"창조와 타락, 구속의 시작을 배웁니다.","courseCards.28.title":"사사기","courseCards.28.body":"각자 소견대로 행하던 시대에 하나님의 신실한 구원을 봅니다.","courseCards.29.title":"성경 종합 개관","courseCards.29.body":"성경 전체의 구조와 흐름, 구속의 주선을 개관합니다.","courseCards.30.title":"성경 지리","courseCards.30.body":"지리적 배경을 통해 성경 이야기를 읽습니다.","courseCards.31.title":"성경 표기 연구법","courseCards.31.body":"표기와 귀납 방법으로 견고한 개인 성경 연구 습관을 세웁니다.","courseCards.32.title":"구약 구속 예표 신학","courseCards.32.body":"본문과 구속사 안에서 예표와 그 가리키는 바를 엄밀하게 연구합니다.","courseCards.33.title":"기독교 교파와 신학 사상","courseCards.33.body":"주요 전통과 공통된 기초, 중요한 차이, 그리고 연합을 살핍니다.","courseCards.34.title":"평신도 조직신학","courseCards.34.body":"평신도를 위한 교리 개관으로 신앙의 틀을 세웁니다.","courseCards.35.title":"복음주의 신학의 핵심","courseCards.35.body":"복음주의 신앙의 핵심 교리와 입장을 파악합니다.","courseCards.36.title":"상황화 신학","courseCards.36.body":"아시아 상황에서 성경에 충실하게 신앙을 사고하고 실천합니다.","courseCards.37.title":"기독교 교육","courseCards.37.body":"성경 원리로 교회와 가정의 신앙 교육을 세웁니다.","courseCards.38.title":"개혁주의(칼빈주의)와 복음주의 신학","courseCards.38.body":"개혁주의 전통과 복음주의 신학의 연원과 차이를 배웁니다.","courseCards.39.title":"기독교 윤리","courseCards.39.body":"성경 원리로 현대 윤리 문제에 응답합니다.","courseCards.40.title":"세계관","courseCards.40.body":"다양한 세계관을 분별하고 성경적 안목을 세웁니다.","courseCards.41.title":"종교 비교","courseCards.41.body":"주요 종교를 이해하고 복음의 독특성을 붙듭니다.","courseCards.42.title":"이슬람 이해","courseCards.42.body":"이슬람 신앙을 이해하고 무슬림에게 복음을 전합니다.","courseCards.43.title":"중국의 이단","courseCards.43.body":"이단을 분별하고 순수한 신앙을 지킵니다.","courseCards.44.title":"새신자 사역","courseCards.44.body":"체계적으로 새신자를 신앙에 뿌리내리고 교회에 정착시킵니다.","courseCards.45.title":"새신자 교재","courseCards.45.body":"새신자 양육 교재의 작성과 활용 실무입니다.","courseCards.46.title":"기독교인 생활 기초","courseCards.46.body":"일상에서 신앙과 경건, 증거를 훈련합니다.","courseCards.47.title":"확신의 생활","courseCards.47.body":"구원의 확신을 세우고 견고하고 소망 있는 신앙을 삽니다.","courseCards.48.title":"제자의 삶","courseCards.48.body":"제자로서 그리스도를 따르며 안정된 삶의 리듬을 세웁니다.","courseCards.49.title":"기도와 경건 생활","courseCards.49.body":"능력 있는 기도와 안정된 경건의 리듬을 세웁니다.","courseCards.50.title":"예배학","courseCards.50.body":"예배의 성경적 의미와 예배 순서 구성을 배웁니다.","courseCards.51.title":"전도법","courseCards.51.body":"복음의 메시지와 방법, 상담과 후속 양육을 익힙니다.","courseCards.52.title":"비전과 사명","courseCards.52.body":"교회의 사명과 영적 비전, 섬김의 방향을 세웁니다.","courseCards.53.title":"소그룹 운영","courseCards.53.body":"건강한 소그룹을 세우고 인도하며 배가합니다.","courseCards.54.title":"영적 전쟁","courseCards.54.body":"영적 전쟁의 성경 원리와 하나님의 전신갑주를 배웁니다.","courseCards.55.title":"말씀을 통한 내적 치유","courseCards.55.body":"말씀과 기도, 정체성, 관계 회복과 삶의 새로워짐을 다룹니다.","courseCards.56.title":"설교학","courseCards.56.body":"해석에서 메시지 구성까지 충실하고 명료한 설교를 배웁니다.","courseCards.57.title":"설교 실습","courseCards.57.body":"실제 강단 훈련으로 설교 역량을 다듬습니다.","courseCards.58.title":"예배 인도학","courseCards.58.body":"회중 찬양과 예배 인도의 원리와 기술을 배웁니다.","courseCards.59.title":"협담학(목회 상담)","courseCards.59.body":"경청과 상담, 영적 동행의 기본을 배웁니다.","courseCards.60.title":"교회 운영","courseCards.60.body":"치리와 동역, 사역 기획까지 교회 운영 실무입니다.","courseCards.61.title":"주일학교 교육","courseCards.61.body":"어린이와 청소년 주일학교의 이념과 실무입니다.","courseCards.62.title":"이스라엘 문화","courseCards.62.body":"성경 배경이 되는 이스라엘의 역사와 문화를 배웁니다.","courseCards.63.title":"세계 교회사","courseCards.63.body":"2천 년 교회의 여정과 영적 유산을 개관합니다.","courseCards.64.title":"중국 교회사와 신앙의 뿌리","courseCards.64.body":"중국 교회의 역사와 신앙의 계승, 상황 속에서의 신실함을 배웁니다.","courseCards.65.title":"헬라어","courseCards.65.body":"신약 헬라어 기초를 배워 원문을 읽습니다.","courseCards.66.title":"히브리어","courseCards.66.body":"구약 히브리어 입문 요소를 익힙니다.","courseCards.67.title":"인공지능과 목회 실천","courseCards.67.body":"AI 도구를 설교 준비, 목양, 사역 관리에 지혜롭게 활용합니다.",
  "courses.filters.nt":"신약 각 권","courses.filters.ot":"구약 각 권","courses.filters.tools":"언어와 도구",
  "courses.title":"교육 과정","courses.desc":"신학사(B.Th) 과정: 필수 35과목, 선택 13과목, 실천 훈련 11항목. 학점제·과목별 수강, 졸업 100학점.","courses.filterGroup":"과목 필터","courses.levelGroup":"학위 과정별 필터","courses.byLevel":"학위 과정","courses.note.all":"신학사(B.Th): 필수 35과목 · 96학점, 선택 13과목과 실천 훈련 11항목, 졸업 100학점.","courses.note.bth":"신학사(B.Th): 필수 35과목 · 96학점, 선택 13과목과 실천 훈련 11항목, 졸업 100학점.","courses.note.mdiv":"목회학석사(M.Div) 과정과 과목별 학점은 아직 확정 중이어서 학점을 표시하지 않습니다.","courses.note.dmin":"목회학박사(D.Min) 과정과 과목별 학점은 아직 확정 중이어서 학점을 표시하지 않습니다.","courses.note.none":"이 과목들은 아직 학위 과정에 편성되지 않았습니다.","courses.byCategory":"분야","courses.levels.all":"전체 과정","courses.levels.bth":"신학사 B.Th","courses.levels.mdiv":"목회학석사 M.Div","courses.levels.dmin":"목회학박사 D.Min","courses.levels.none":"기타 과목","courses.credits":"{n}학점","courses.ctaNote":"개강 시기, 수업 기간, 지원 조건은 입학 담당자에게 문의해 주세요.","courses.ctaAdmissions":"입학 안내 보기","courses.filters.all":"전체","courses.filters.bible":"성경 기초와 연구","courses.filters.theology":"신학과 사상","courses.filters.ministry":"실천신학과 목양","courses.searchLabel":"과목명 또는 과목 코드로 검색","courses.searchPlaceholder":"과목명 또는 코드 검색…","courses.searchClear":"검색 지우기","courses.noResult":"「{q}」와 일치하는 과목이 없습니다. 다른 키워드를 써 보시거나 검색을 지우고 전체를 보세요.","courses.count":"{n}개 과목 표시 중","courses.more":"전체 과목 펼치기 (외 {n}과목)","courses.less":"과목 목록 접기",
  "programs.title":"교육 프로그램","programs.desc":"학점제 · 과목별 수강·납부: 신학사부터 박사 연구까지, 필요 학점을 채우면 졸업합니다. 2026학년도 B.Th 모집 중입니다. 자세한 내용은 문의해 주세요.",
  "programs.degree.title":"학위 과정","programs.degree.sub":"학점제로 과목별 이수, 규정 학점을 채우면 졸업. 학적은 AMAS 본교 심사로 등록.","programs.equip.title":"자격·훈련 과정","programs.equip.sub":"현직 목회자와 평신도를 위한 단기 훈련",
  "programs.items.laycert.badge":"수료","programs.items.laycert.name":"평신도 지도자 과정","programs.items.laycert.desc":"36학점 · 3개월마다 10일 집중 과정 · 학점 이수 시 수료","programs.items.pdip.badge":"디플로마","programs.items.pdip.name":"목회 훈련 디플로마","programs.items.pdip.desc":"60학점 · 온라인 과목별 수강 · 수료증 발급","application.programs.laycert":"평신도 지도자 과정(수료)","application.programs.pdip":"목회 훈련 디플로마",
  "programs.items.bth.name":"신학사","programs.items.bth.desc":"10월반 개강 · 11월반 모집 중 · 100학점 · 과목별 수강, 온라인 + 오프라인",
  "programs.items.gdip.name":"목회연구석사 (G.Dip)","programs.items.gdip.desc":"과목별 수강 · M.Div 연계",
  "programs.items.mdiv.name":"목회학석사","programs.items.mdiv.desc":"과목별 수강 · 전임 사역을 위한 신학·목회 훈련",
  "programs.items.dmin.name":"목회학박사","programs.items.dmin.desc":"D.Min · 연구와 실천(논문 포함)",
  "programs.items.pastor.badge":"연수","programs.items.pastor.name":"목회자 연수","programs.items.pastor.desc":"현직 목회자의 지속적 재충전과 갱신",
  "programs.items.preaching.badge":"설교","programs.items.preaching.name":"설교학교","programs.items.preaching.desc":"본문 해석부터 선포까지 집중 훈련",
  "programs.items.missionary.badge":"선교","programs.items.missionary.name":"선교사 훈련","programs.items.missionary.desc":"타문화 사역의 소명 분별과 파송 준비",
  "programs.note":"각 과정의 개설 시기·수학 연한·지원 자격은 「입학 지원」 또는 연락처를 통해 입학 담당자에게 문의해 주세요.",
  "nav.programs":"교육 프로그램",
  "digital.title":"디지털 캠퍼스","digital.desc":"본교는 과정·자료·공동체를 하나의 입구로 연결하는 학습 플랫폼을 구축하고 있습니다.",
  "digital.items.0.title":"원격 강의실","digital.items.0.body":"수강 중인 과목·실시간 강의·다시보기를 한곳에 모아 모바일에서도 이어서 학습합니다.",
  "digital.items.1.title":"도서관 자료","digital.items.1.body":"강의안·오디오·연구 자료가 도서관과 과목 자료 페이지에 함께 제공됩니다.",
  "digital.items.2.title":"동문 커뮤니티","digital.items.2.body":"토론·중보기도·멘토 피드백·음성방으로 학습과 공동체가 연결됩니다.",
  "digital.ai.cta":"3분 빠른 탐색 · 미리 체험","digital.ai.ctaNote":"전체 신앙 성장 프로필(12가지 사역 성향, 4개 영역 별도 측정)은 「AMAS 신학교」 앱에서 만들어집니다.",
  "digital.app.web":"웹 앱 열기",
  "digital.ai.title":"맞춤 신학 · AI 개인 맞춤 훈련","digital.ai.quote":"\u201c모든 사람이 같은 과목에서 시작할 필요는 없습니다.\u201d","digital.ai.body":"AI가 당신의 신앙·성경·신학·삶·사역 상황을 대화로 평가하여 신학 성장 프로필을 만들고, 개인 맞춤 훈련 경로를 설계합니다. 학습 중에도 계속 평가하고 조정하여 실제 사역으로 파송될 때까지 함께합니다.","digital.ai.f0":"당신을 알기","digital.ai.f1":"평가","digital.ai.f2":"성장 프로필","digital.ai.f3":"맞춤 경로","digital.ai.f4":"지속 조정","digital.items.3.title":"강의 맛보기","digital.items.3.body":"엄선된 무료 공개 강의를 먼저 듣고 등록을 결정하세요.","digital.items.4.title":"학습 경로","digital.items.4.body":"수료 과정부터 박사 연구까지 단계별 경로를 한눈에.","digital.items.5.title":"온라인 상담","digital.items.5.body":"공지·질의응답·입학 상담을 언제든 손안에서.",
  "digital.note.label":"개발 중: ","digital.note.body":"학습 앱은 내부 테스트 중이며 정식 출시 후 이곳에서 다운로드할 수 있습니다.",
  "admissions.title":"2026학년도 신학사 B.Th 모집","admissions.desc":"성실히 훈련받고 꾸준히 성장하며 섬김에 참여하려는 이들을 위한 유연하고 실천 중심적인 신학 교육의 길을 제공합니다.","tuition.title":"등록금과 학업 지원","tuition.motto":"훈련받기를 원하는 모든 이에게 계속 배울 길이 열려 있기를.","tuition.mode":"과목별 수강 · 과목별 납부",
  "tuition.p1":"AMAS는 과목별 수강·과목별 납부 방식을 채택합니다. 학생은 자신의 진도에 따라 과목을 선택하며 학기·학년 전체 비용을 한 번에 부담할 필요가 없어 학습 계획이 유연해지고 일시적 경제 부담이 줄어듭니다. 구체적인 과목 비용은 입학 담당자에게 직접 문의해 주세요.",
  "tuition.p2":"신학 훈련에는 학생의 성실한 헌신과 함께 학교·교수·사역팀이 감당하는 교육 비용이 필요합니다. 따라서 등록금을 성실히 납부하는 것은 배움에 대한 헌신이자 교육 사역을 향한 후원입니다.",
  "tuition.v1":"“할 마음만 있으면 있는 대로 받으실 터이요 없는 것은 받지 아니하시리라.”","tuition.v1ref":"—— 고린도후서 8:12",
  "tuition.p3":"그러므로 경제적 어려움이 신학 훈련의 장벽이 되어서는 안 됩니다. 실제로 어려움이 있으나 성실히 배우기를 원하는 학생은 입학처나 교무처에 사정을 알려 주시면, 학교가 개별 상황에 따라 등록금 감면·분납·기타 학업 지원을 제공합니다.",
  "tuition.p4":"우리의 원칙은 단순히 “등록금을 낮추는 것”이 아니라, 진심으로 배우기를 원하는 모든 이가 계속 훈련받을 수 있는 길을 찾도록 돕는 것입니다.",
  "tuition.v2":"“말씀을 가르침을 받는 자는 가르치는 자와 모든 좋은 것을 함께 하라.”","tuition.v2ref":"—— 갈라디아서 6:6",
  "tuition.p5":"AMAS는 건강한 배움의 문화를 소망합니다. 여력이 있는 학생은 등록금을 성실히 부담하고, 어려운 학생은 도움을 받으며, 여유가 있는 이는 <a href=\"#giving\">후원</a>으로 다른 학생의 훈련을 돕습니다.",
  "tuition.ctaFee":"과목 비용 문의","tuition.ctaAid":"학업 지원 신청",
  "tuition.pr.title":"등록금 원칙","tuition.pr.0":"등록금은 과목 단위로 산정되며, 금액은 입학 담당자에게 문의","tuition.pr.1":"과목별 납부, 연간 일시납 요구 없음","tuition.pr.2":"경제적 어려움이 있는 경우 개별 심사와 학업 지원 신청 가능","tuition.pr.3":"경제적 이유만으로 진지하게 훈련을 구하는 학생을 거절하지 않음","tuition.pr.4":"감면·분납·지원 방식은 학교와 개별 상담으로 결정",
  "life.title":"배움은 홀로 이루어지지 않습니다.","life.desc":"강의·제자훈련·소그룹·교회 섬김과 실제 삶이 함께 신학 교육을 이룹니다.","life.items.0.title":"멘토 동행","life.items.0.body":"수업 밖에서도 삶의 동행과 방향 분별을 중시합니다.","life.items.0.p0":"정기적인 일대일 동행과 중보기도","life.items.0.p1":"학업 방향과 사역 소명의 분별","life.items.0.p2":"경륜 있는 목회자와 동행하는 영적 네트워크","life.items.1.title":"소그룹 학습","life.items.1.body":"토론·사례·상호 피드백으로 배움을 깊게 합니다.","life.items.1.p0":"고정 학습 소그룹에서 서로 돌봄","life.items.1.p1":"과목 토론·사례 나눔·상호 피드백","life.items.1.p2":"지역을 넘는 온라인 교제 생활","life.items.2.title":"실천 섬김","life.items.2.body":"배운 것을 교회·가정·일터·선교 현장으로 가져갑니다.","life.items.2.p0":"지역 교회와 동역하는 섬김의 자리","life.items.2.p1":"전도·제자훈련·심방 등 실천 배치","life.items.2.p2":"치앙마이 현장 집중 훈련과 실습 주간","life.items.3.title":"예배와 경건","life.items.3.body":"예배와 기도에 뿌리내려, 사역보다 생명이 먼저입니다.","life.items.3.p0":"규칙적인 경건과 기도 훈련","life.items.3.p1":"예배 모임과 예배 섬김 참여","life.items.3.p2":"공동체 안에서 경건과 인격을 세움",
  "life.rhythm.title":"주간 학습 리듬","life.rhythm.0":"온라인 수업과 읽기 과제","life.rhythm.1":"소그룹 토론과 상호 피드백","life.rhythm.2":"제자훈련과 멘토 시간","life.rhythm.3":"교회 섬김과 삶의 실천",
  "resources.title":"자료실","resources.searchLabel":"자료 검색","resources.searchPlaceholder":"자료 검색…","resources.count":"{n}개 자료 검색됨","resources.items.0":"신입생 안내서","resources.items.1":"B.Th 과목 목록","resources.items.2":"등록금과 학업 지원","resources.items.3":"온라인 지원(빠른 통로)","resources.items.4":"입학지원서(전체 Word판)","resources.items.5":"작성한 지원서 업로드","actions.upload":"업로드 ↑","upload.name":"이름","upload.contact":"연락처(이메일 / 위챗 / 전화)","upload.file":"작성한 지원서 선택(Word 또는 PDF)","upload.submit":"업로드 및 제출","upload.note":"자료는 입학 담당자 이메일로 바로 전송되며, 제출 후 새 페이지에 확인이 표시됩니다.","upload.hint":"Word 또는 PDF, 파일당 최대 {max}.","upload.badType":"지원하지 않는 파일 형식입니다. {types} 형식으로 올려 주세요. 입력한 내용은 그대로 남아 있습니다.","upload.tooBig":"파일이 {size}로 {max} 제한을 넘었습니다. 압축 후 다시 올리거나 입학 담당자에게 직접 문의해 주세요. 입력한 내용은 그대로 남아 있습니다.","upload.popupBlocked":"브라우저가 확인 페이지를 차단했습니다. 팝업을 허용한 뒤 「업로드 및 제출」을 다시 눌러 주세요. 입력한 내용은 그대로 남아 있습니다.","upload.pending":"양식을 업로드 통로로 넘겼습니다. 이 페이지에서는 도착 여부를 확인할 수 없습니다. 새로 열린 확인 페이지에서 결과를 확인해 주세요. 확인 페이지가 열리지 않았거나 성공 표시가 없으면 여기로 돌아와 다시 시도하시거나 입학 담당자에게 직접 문의해 주세요. 입력한 내용은 그대로 남아 있습니다.",
  "courses.filters.history":"역사와 문화","training.0":"성경 통독 훈련(3회) · 1학점","training.1":"성경 암송 훈련 · 1학점","training.2":"가정 예배 훈련 · 1학점","training.3":"인간관계 훈련 · 1학점","training.4":"드림(헌금) 훈련 · 1학점","training.title":"실천 훈련(11항목)","training.note":"다음 11개 실천 훈련은 학교가 확인·인정하며, 학점은 졸업 학점에 포함됩니다.","verse.courses":"“너는 진리의 말씀을 옫게 분별하며 부끄러울 것이 없는 일꾼으로 인정된 자로 자신을 하나님 앞에 드리기를 힘쓰라.”","verse.coursesRef":"— 디모데후서 2:15","verse.adm":"“나를 따라오라 내가 너희를 사람을 끬는 어부가 되게 하리라.”","verse.admRef":"— 마태복음 4:19","verse.life":"“철이 철을 날카롭게 하는 것 같이 사람이 그의 친구의 얼굴을 빛나게 하느니라.”","verse.lifeRef":"— 잠언 27:17","verse.digital":"“주의 말씀은 내 발에 등이요 내 길에 빛이니이다.”","verse.digitalRef":"— 시편 119:105","verse.res":"“모든 성경은 하나님의 감동으로 된 것으로 교훈과 책망과 바르게 함과 의로 교육하기에 유익하니.”","verse.resRef":"— 디모데후서 3:16",
  "footer.desc":"말씀과 기도에 뿌리내려 아시아의 추수밭으로 나아갈 일꾼을 세웁니다. 치앙마이 캠퍼스와 온라인 강의실이 중국어권 교회와 타문화 선교를 섬깁니다.","footer.c1":"학교","footer.c2":"배움","footer.c3":"시작하기",
  "faq.title":"자주 묻는 질문","faq.items.0.q":"신학 배경이 없어도 지원할 수 있나요?","faq.items.0.a":"네. 우리는 꾸준한 학습, 학습 규율 준수, 진지하게 훈련받으려는 의지를 더 중요하게 봅니다.","faq.items.1.q":"수업은 전부 온라인인가요?","faq.items.1.a":"유연 학습을 원칙으로 온라인 수업을 제공하며, 동시에 치앙마이 현장 제자훈련·실습·공동체 학습 참여를 권장합니다.","faq.items.2.q":"수료 후 학적 등록과 학위 수여는 누가 하나요?","faq.items.2.a":"학적은 AMAS 본교의 심사를 거쳐 등록되며, 학교의 정식 제도에 따라 졸업과 학위 절차가 진행됩니다.","faq.items.3.q":"지원은 어떻게 시작하나요?","faq.items.3.a":"「입학 지원」을 눌러 기본 정보와 학업 동기를 작성하시면, 이후 입학 담당자가 연락드려 다음 단계를 안내합니다.",
  "giving.cta":"동역 방법 알아보기","giving.ctaNote":"구체적인 방법은 담당자가 일대일로 안내합니다.",
  "giving.title":"후원과 동역","giving.verse":"“각각 그 마음에 정한 대로 할 것이요 인색함으로나 억지로 하지 말지니 하나님은 즐겁게 내는 자를 사랑하시느니라.”","giving.verseRef":"— 고린도후서 9:7","giving.desc":"신학 교육은 함께 세워가는 사역입니다. 당신의 후원은 훈련받기 원하는 학생이 학업을 마치도록 돕고, 교육과 선교 사역을 지탱합니다.","giving.d1":"학생 장학","giving.d1b":"경제적 어려움이 있는 학생의 훈련을 돕습니다","giving.d2":"교육 사역","giving.d2b":"교수진과 커리큘럼을 지원합니다","giving.d3":"선교사 훈련","giving.d3b":"파송을 준비하는 일꾼을 돕습니다","giving.ok":"접수되었습니다. 주님께서 당신의 드림을 기억하시기를!","giving.fail":"서버가 거부하여 전달되지 않았습니다. 잠시 후 다시 시도하거나 직접 연락해 주세요.","giving.unsure":"서버 응답을 받지 못해 전달 여부를 확인할 수 없습니다. 입력하신 내용은 그대로 남아 있습니다. 중복 전송을 피하기 위해 다시 보내기 전에 직접 연락해 확인해 주세요.","giving.note":"후원은 전적으로 자발적이며 학생 장학·교육·선교 사역에 사용됩니다. 사용 내역은 언제든 문의하실 수 있습니다.","faq.items.4.q":"AMAS를 어떻게 도울 수 있나요?","faq.items.4.a":"기도로 함께해 주세요. 학생 장학·교육·선교사 훈련을 위해 후원하실 수 있으며(「후원과 동역」 참조), 주변에 학교를 소개하는 것도 귀한 동역입니다.",
  "promo.tab":"2026학년도 모집 중","promo.title":"2026학년도 신학사 B.Th 모집 중","promo.desc":"온라인 + 치앙마이 오프라인 · 과목별 수강 · 10월반 개강, 11월반 모집 중. 먼저 알아보고 싶으신가요? 입학 도우미가 언제든 답해 드립니다.","promo.ask":"바로 상담","promo.apply":"입학 지원","admissions.countdown":"10월반 개강 · 11월반 모집 중","admissions.started":"10월반 개강 · 11월반 모집 중","actions.copy":"복사","toast.copied":"복사되었습니다","faq.ask.title":"더 궁금한 점이 있으신가요?","faq.ask.desc":"AI 상담 도우미가 언제든 답해 드립니다. 입학 담당자에게 직접 메시지를 남기셔도 빠르게 회신드립니다.","faq.ask.ai":"AI 상담 도우미에게 묻기","faq.ask.leave":"입학처에 메시지 남기기",
  "contact.title":"더 알고 싶으신가요?","contact.desc":"질문을 남겨 주시면 남겨 주신 연락처로 회신드립니다.","contact.locationLabel":"지역","contact.studyLabel":"학습","contact.studyValue":"온라인 + 오프라인","contact.emailLabel":"이메일","contact.phoneLabel":"전화(태국)","contact.phoneCNLabel":"전화(중국)","contact.lineLabel":"Line","contact.wechatLabel":"위챗",
  "form.name":"이름","form.contact":"이메일 / Line / 위챗","form.message":"문의 내용","form.send":"문의 보내기",
  "form.okDemo":"접수되었습니다. 데모 버전은 문의를 브라우저에만 저장합니다.","form.ok":"접수되었습니다. 남겨 주신 연락처로 곧 연락드리겠습니다.","form.error":"서버가 이 제출을 거부하여 전달되지 않았습니다. 잠시 후 다시 시도하시거나 직접 연락해 주세요.","form.unsure":"서버 응답을 받지 못해 전달 여부를 확인할 수 없습니다. 입력하신 내용은 그대로 남아 있습니다. 중복 제출을 피하기 위해 다시 보내기 전에 직접 연락해 확인해 주세요.",
  "video.title":"학교 소개 영상","video.placeholder":"영상 플레이어 자리가 준비되어 있습니다. YouTube / Vimeo / MP4 링크를 연결하면 됩니다.",
  "application.title":"입학 지원","application.hint":"본 양식은 본교 입학지원서와 항목이 같습니다. '선택' 항목은 비워 두셔도 되며, 입학 담당자가 이후 함께 보완합니다.","application.pleaseSelect":"선택해 주세요",
  "application.fields.nameZh":"이름(한자/중문)","application.fields.nameEn":"이름(영문)","application.fields.gender":"성별","application.fields.birth":"생년월","application.fields.nationality":"국적","application.fields.language":"주 사용 언어","application.fields.phone":"휴대전화","application.fields.email":"Email / QQ / 위챗","application.fields.city":"거주 주소",
  "application.fields.church":"현재 출석 교회","application.fields.churchType":"교회 유형","application.fields.conversion":"신앙 시작 시기(대략)","application.fields.baptism":"세례 시기(대략)","application.fields.role":"현재 섬김 / 역할","application.fields.referrer":"추천인과 연락처",
  "application.fields.program":"지원 과정","application.fields.eduLevel":"최종 학력","application.fields.eduSchool":"출신 학교(선택)","application.edu.secondary":"고졸 이하","application.edu.college":"전문학사","application.edu.bachelor":"학사","application.edu.master":"석사 이상","application.fields.mode":"선호하는 학습 방식","application.fields.gifts":"은사(선택)","application.fields.motivation":"자기소개 및 신앙 간증","application.ph.motivation":"아래 네 가지에서 시작하시면 됩니다. 길이는 상관없으며, 화려한 표현보다 솔직한 내용이 더 중요합니다:\n1. 어떻게 주님을 믿게 되셨습니까? 삶에 전환점이 있었습니까?\n2. 현재 교회나 사역지에서 어떤 섬김을 하고 계십니까?\n3. 지금 이 시점에 신학 훈련을 받고자 하시는 이유는 무엇입니까?\n4. 앞으로 하나님과 사람을 어떻게 섬기기를 원하십니까?",
  "application.genders.male":"남","application.genders.female":"여",
  "application.languages.mandarin":"표준중국어","application.languages.cantonese":"광둥어","application.languages.other":"기타",
  "application.churchTypes.tspm":"삼자교회","application.churchTypes.house":"가정교회","application.churchTypes.other":"기타",
  "application.programs.bth":"신학사 B.Th(2026학년도 모집)","application.programs.gdip":"목회연구석사 G.Dip","application.programs.mdiv":"목회학석사 M.DIV","application.programs.dmin":"목회학 / 선교학 박사 D.MIN / D.MISS","application.programs.pastor":"목회자 연수","application.programs.preaching":"설교학교","application.programs.missionary":"선교사 훈련",
  "application.modes.online":"온라인 중심","application.modes.onsite":"오프라인 중심","application.modes.hybrid":"온라인 + 오프라인",
  "application.consent":"위 정보가 사실임을 확인하며, 학교의 후속 연락과 입학 안내를 받는 데 동의합니다.","application.back":"이전","application.next":"다음","application.submit":"지원서 제출",
  "application.okDemo":"지원서가 데모 데이터로 저장되었습니다. 정식 오픈 시 백엔드 연동이 필요합니다.","application.ok":"지원서가 전송되었습니다. 입학 담당자가 곧 연락드리겠습니다.","application.error":"서버가 이 제출을 거부하여 전달되지 않았습니다(입력 내용이 요건에 맞지 않을 수 있습니다). 입력 내용을 확인한 뒤 다시 시도하시거나 아래 연락처로 문의해 주세요.","application.unsure":"서버 응답을 받지 못해 지원서가 접수되었는지 확인할 수 없습니다. 입력하신 내용은 그대로 남아 있고 창도 닫히지 않았습니다. 같은 지원서를 두 번 보내지 않도록, 다시 제출하기 전에 아래 연락처로 입학 담당자에게 접수 여부를 확인해 주세요.","application.timeout":"서버 응답 대기 시간이 초과되어 지원서가 접수되었는지 확인할 수 없습니다. 입력하신 내용은 그대로 남아 있고 창도 닫히지 않았습니다. 같은 지원서를 두 번 보내지 않도록, 다시 제출하기 전에 아래 연락처로 입학 담당자에게 접수 여부를 확인해 주세요.",
  "application.stepOf":"4단계 중 {n}단계",
  "review.fullName":"이름(중문)","review.englishName":"이름(영문)","review.gender":"성별","review.birth":"생년월","review.nationality":"국적","review.language":"사용 언어","review.phone":"휴대전화","review.email":"Email / QQ / 위챗","review.location":"주소","review.church":"교회","review.churchType":"교회 유형","review.conversionDate":"신앙 시작","review.baptismDate":"세례","review.role":"섬김 / 역할","review.referrer":"추천인","review.program":"지원 과정","review.eduLevel":"최종 학력","review.eduSchool":"출신 학교","review.mode":"학습 방식","review.gifts":"은사","review.motivation":"자기소개 및 간증",
  "application.fields.phoneFixed":"유선 전화(선택)","application.fields.churchPhone":"교회 전화(선택)","application.fields.family":"가족 사항(선택)","application.fields.familyStatus":"가정 상황(선택)","application.fields.health":"건강 상태(선택)","application.fields.personality":"성격(선택)","application.fields.eduRows":"학력 – 최종 학력부터(선택)","application.fields.workRows":"경력 / 사역 이력(선택)","application.fields.vision":"비전(선택)","application.programs.dip":"대학 DIP","application.ph.school":"학교","application.ph.city":"도시","application.ph.start":"입학 연월","application.ph.end":"졸업 연월","application.ph.degree":"학위 / 졸업장","application.ph.org":"교회 / 기관","application.ph.from":"시작 연월","application.ph.to":"종료 연월","application.ph.title":"직위","application.ph.rel":"관계","application.ph.name":"이름","application.ph.birth":"생년월","application.ph.faith":"신앙","review.phone_fixed":"유선 전화","review.phone_church":"교회 전화","review.family":"가족","review.family_status":"가정 상황","review.health":"건강 상태","review.personality":"성격","review.edu":"학력","review.work":"경력 / 사역","review.vision":"비전",
  "board.aria":"온라인 수업과 공지","board.live":"온라인 수업","board.guest":"청강 환영","board.join":"온라인 수업 입장","board.id":"회의 ID","board.pw":"암호","board.video":"과정 소개 · 개강 안내","board.yt":"YouTube에서 보기","board.cn":"중국에서 보기","board.ann":"공지사항"
 },
 th: {
  /* 学士班 B.Th 课程（2026-11-27 Enos：按 mdiv课程设置.docx 统一；数据源 scripts/data/bth-curriculum.json） */
  "bthCourse.0.title":"พันธกิจผู้เชื่อใหม่","bthCourse.0.body":"ช่วยผู้เชื่อใหม่หยั่งรากและเข้าร่วมคริสตจักรอย่างเป็นระบบ","bthCourse.1.title":"สื่อการสอนผู้เชื่อใหม่","bthCourse.1.body":"การเขียนและใช้สื่อเลี้ยงดูผู้เชื่อใหม่","bthCourse.2.title":"พิธีนมัสการ","bthCourse.2.body":"ความหมายตามพระคัมภีร์ของการนมัสการและการจัดลำดับพิธี","bthCourse.3.title":"การรักษาด้วยพระวจนะ","bthCourse.3.body":"ประกาศพระวจนะ วิงวอน และดูแลผู้เจ็บป่วย","bthCourse.4.title":"การเลี้ยงดูฆราวาส (ความมั่นใจ)","bthCourse.4.body":"ความมั่นใจในความรอดและความเชื่อที่มั่นคงมีความหวัง","bthCourse.5.title":"การเลี้ยงดูฆราวาส (สาวก)","bthCourse.5.body":"ติดตามพระคริสต์ในฐานะสาวกด้วยจังหวะชีวิตที่มั่นคง","bthCourse.6.title":"เทศนศาสตร์","bthCourse.6.body":"จากการตีความสู่การเรียบเรียง เทศนาอย่างซื่อสัตย์และชัดเจน","bthCourse.7.title":"การประกาศข่าวประเสริฐ","bthCourse.7.body":"ข่าวสาร วิธีการ และการติดตามผลในการประกาศ","bthCourse.8.title":"กลุ่มย่อย","bthCourse.8.body":"สร้าง นำ และทวีคูณกลุ่มย่อยที่แข็งแรง","bthCourse.9.title":"ภาพรวมพระคัมภีร์","bthCourse.9.body":"โครงสร้าง เส้นเรื่อง และแนวการไถ่ของพระคัมภีร์ทั้งเล่ม","bthCourse.10.title":"โรม","bthCourse.10.body":"ศึกษาอย่างเป็นระบบเรื่องการชอบธรรมโดยความเชื่อและชีวิตใหม่","bthCourse.11.title":"ศาสนศาสตร์ระบบ 1","bthCourse.11.body":"ศาสนศาสตร์ระบบ ภาคที่หนึ่ง: วางกรอบหลักคำสอนทั้งหมดและรากฐานความเชื่อที่มั่นคง","bthCourse.12.title":"การเยียวยาภายใน 1 วัน","bthCourse.12.body":"หลักสูตรเข้มข้นหนึ่งวัน: เข้าใจและประสบการเยียวยาภายในในความจริงและพระวิญญาณ","bthCourse.13.title":"กิจการ","bthCourse.13.body":"ติดตามคริสตจักรยุคแรก ข่าวประเสริฐจากเยรูซาเล็มถึงสุดปลายแผ่นดินโลก","bthCourse.14.title":"ฝึกเทศนา 1","bthCourse.14.body":"ฝึกฝนการเทศนาบนธรรมาสน์จริง","bthCourse.15.title":"ศาสนศาสตร์ระบบ 2","bthCourse.15.body":"ศาสนศาสตร์ระบบ ภาคที่สอง: ศึกษาหลักคำสอนสำคัญให้ลึกซึ้งยิ่งขึ้น","bthCourse.16.title":"มัทธิว","bthCourse.16.body":"ศึกษาข่าวสารแห่งอาณาจักร กษัตริย์พระคริสต์และวิถีสาวก","bthCourse.17.title":"วัฒนธรรมอิสราเอล","bthCourse.17.body":"ประวัติศาสตร์และวัฒนธรรมอิสราเอลเบื้องหลังพระคัมภีร์","bthCourse.18.title":"ภาษากรีก","bthCourse.18.body":"พื้นฐานภาษากรีกพันธสัญญาใหม่เพื่ออ่านต้นฉบับ","bthCourse.19.title":"ยอห์น","bthCourse.19.body":"รู้จักพระเยซูและพระราชกิจ เพื่อได้ชีวิตโดยเชื่อในพระนาม","bthCourse.20.title":"ประวัติศาสตร์คริสตจักรโลก","bthCourse.20.body":"สองพันปีของคริสตจักรและมรดกฝ่ายวิญญาณ","bthCourse.21.title":"วิธีนำนมัสการสรรเสริญ","bthCourse.21.body":"หลักและทักษะการนำนมัสการที่ประชุม","bthCourse.22.title":"1 โครินธ์","bthCourse.22.body":"ระเบียบคริสตจักร ศาสนศาสตร์กางเขน และการสร้างชุมชน","bthCourse.23.title":"ฝึกเทศนา 2","bthCourse.23.body":"ฝึกเทศนาบนธรรมาสน์ต่อจากภาค 1 เพื่อพัฒนาการเทศนา","bthCourse.24.title":"การเยียวยาภายใน","bthCourse.24.body":"การรักษาและปลดปล่อยจากบาดแผลภายในในความจริงและพระวิญญาณ","bthCourse.25.title":"ฮีบรู","bthCourse.25.body":"พระคริสต์มหาปุโรหิตผู้ประเสริฐกว่า ยึดความหวังที่เราสารภาพ","bthCourse.26.title":"การให้คำปรึกษาอภิบาล","bthCourse.26.body":"การฟัง การให้คำปรึกษา และการเดินเคียงข้างฝ่ายวิญญาณ","bthCourse.27.title":"ประวัติศาสตร์คริสตจักรจีน","bthCourse.27.body":"การมาถึงของข่าวประเสริฐในจีนและการเติบโตของคริสตจักรจีน","bthCourse.28.title":"เอเฟซัส","bthCourse.28.body":"ความล้ำลึกของคริสตจักรในฐานะพระกายพระคริสต์และชีวิตใหม่","bthCourse.29.title":"การบริหารคริสตจักร","bthCourse.29.body":"การปกครอง การทำงานเป็นทีม และการวางแผนพันธกิจ","bthCourse.30.title":"ศาสนศาสตร์ระบบ 3","bthCourse.30.body":"ศาสนศาสตร์ระบบ ภาคที่สาม: ศึกษาหลักคำสอนสำคัญให้ครบและนำไปใช้ในการรับใช้","bthCourse.31.title":"ภาษาฮีบรูพื้นฐาน","bthCourse.31.body":"พื้นฐานภาษาฮีบรูพันธสัญญาเดิม","bthCourse.32.title":"ปัญญาประดิษฐ์กับการอภิบาล","bthCourse.32.body":"ใช้เครื่องมือ AI อย่างชาญฉลาดในการเตรียมเทศนา การดูแล และการบริหารพันธกิจ","bthCourse.33.title":"วิวรณ์","bthCourse.33.body":"วรรณกรรมวิวรณ์ ความหวังสุดท้าย และชัยชนะของคริสตจักร","bthCourse.34.title":"สงครามฝ่ายวิญญาณ","bthCourse.34.body":"หลักพระคัมภีร์เรื่องสงครามฝ่ายวิญญาณและยุทธภัณฑ์ของพระเจ้า","bthCourse.35.title":"ปฐมกาล","bthCourse.35.body":"การทรงสร้าง การล้มลง และจุดเริ่มต้นแห่งการไถ่","bthCourse.36.title":"เลวีนิติ","bthCourse.36.body":"พระเจ้าผู้บริสุทธิ์ การถวายบูชาและการลบมลทิน และการทรงเรียกสู่ชีวิตบริสุทธิ์","bthCourse.37.title":"จริยศาสตร์คริสเตียน","bthCourse.37.body":"ตอบประเด็นจริยธรรมร่วมสมัยด้วยหลักพระคัมภีร์","bthCourse.38.title":"การศึกษาสำหรับเด็ก","bthCourse.38.body":"แนวคิดและการปฏิบัติการศึกษาความเชื่อสำหรับเด็ก","bthCourse.39.title":"ศาสนาเปรียบเทียบ","bthCourse.39.body":"เข้าใจศาสนาหลักและความเป็นเอกลักษณ์ของข่าวประเสริฐ","bthCourse.40.title":"ความเข้าใจอิสลาม","bthCourse.40.body":"ความเชื่ออิสลามและการประกาศข่าวประเสริฐแก่มุสลิม","bthCourse.41.title":"คริสตจักรสามคน","bthCourse.41.body":"รูปแบบคริสตจักรเล็กที่ดูแลกันและสร้างสาวกเป็นกลุ่มละสามคน","bthCourse.42.title":"ภูมิศาสตร์พระคัมภีร์","bthCourse.42.body":"อ่านเรื่องราวพระคัมภีร์ผ่านภูมิประเทศและสถานที่","bthCourse.43.title":"ความเข้าใจโลกทัศน์","bthCourse.43.body":"แยกแยะโลกทัศน์ต่าง ๆ และสร้างมุมมองตามพระคัมภีร์","bthCourse.44.title":"กรณีศึกษาการอภิบาล: ความสำเร็จและความล้มเหลว","bthCourse.44.body":"เรียนรู้จากกรณีการอภิบาลจริง ทั้งความสำเร็จและบทเรียนจากความล้มเหลว","bthCourse.45.title":"ภาวะผู้นำ","bthCourse.45.body":"อุปนิสัย นิมิต และความสามารถนำทีมของผู้นำฝ่ายวิญญาณ","bthCourse.46.title":"ลัทธินอกรีตในจีน","bthCourse.46.body":"แยกแยะคำสอนนอกรีตและรักษาความเชื่อที่บริสุทธิ์","bthCourse.47.title":"การอธิษฐานด้วยฤทธิ์เดช","bthCourse.47.body":"การอธิษฐานและวิงวอนด้วยความเชื่อ พึ่งฤทธิ์เดชของพระวิญญาณบริสุทธิ์","courses.cat.practical":"ศาสนศาสตร์ภาคปฏิบัติ","courses.cat.biblical":"ศาสนศาสตร์พระคัมภีร์","courses.cat.systematic":"ศาสนศาสตร์ระบบ","courses.cat.historical":"ศาสนศาสตร์ประวัติศาสตร์","courses.cat.language":"ภาษา","courses.cat.other":"อื่น ๆ","courses.kind.required":"วิชาบังคับ","courses.kind.elective":"วิชาเลือก","training.5":"ฝึกเขียนคำเทศนา (100 เรื่อง / 600 หน้าขึ้นไป) · 3 หน่วยกิต","training.6":"ฝึกอธิษฐาน (วันละ 1 ชั่วโมง 100 วัน = 1 หน่วยกิต) · 1–3 หน่วยกิต","training.7":"ฝึกประกาศ (ประกาศ 5 คน = 1 หน่วยกิต) · 1–3 หน่วยกิต","training.8":"ฝึกเฝ้าเดี่ยว (Q.T) (100 วัน = 1 หน่วยกิต) · 1–3 หน่วยกิต","training.9":"ฝึกอธิษฐานเช้า (100 วัน = 1 หน่วยกิต) · 1–3 หน่วยกิต","training.10":"ฝึกบุกเบิกคริสตจักร · 3 หน่วยกิต",
  "chat.open":"เปิดแชทสอบถาม","chat.title":"ผู้ช่วยรับสมัคร","chat.subtitle":"ตอบทันที · ฝากข้อความถึงฝ่ายรับสมัครได้","chat.placeholder":"พิมพ์คำถาม…","chat.send":"ส่ง","chat.note":"คำตอบอัตโนมัติอ้างอิงข้อมูลในเว็บไซต์นี้ ข้อความจะถูกส่งต่อให้ฝ่ายรับสมัคร",
  "chat.greeting":"สันติสุขครับ/ค่ะ! ฉันคือผู้ช่วยรับสมัครของวิทยาลัยพระคริสตธรรม AMAS ตอบคำถามเรื่องการสมัคร ค่าเล่าเรียน และรายวิชาได้ หรือจะฝากข้อความถึงฝ่ายรับสมัครโดยตรงก็ได้ อยากทราบเรื่องอะไรครับ/คะ?","chat.timeout":"ครั้งนี้ไม่ได้รับการตอบกลับ เครือข่ายอาจช้า คำถามของคุณถูกใส่กลับในช่องแล้ว ลองอีกครั้งได้ หรือจะฝากข้อความถึงฝ่ายรับสมัครก็ได้","chat.retry":"ลองอีกครั้ง","chat.fallback":"คำถามนี้ยังไม่มีคำตอบที่แน่ชัด แนะนำให้ฝากข้อความถึงฝ่ายรับสมัคร แล้วจะติดต่อกลับโดยเร็ว",
  "chat.chips.apply":"สมัครอย่างไร?","chat.chips.tuition":"ค่าเล่าเรียนเท่าไร?","chat.chips.courses":"มีวิชาอะไรบ้าง?","chat.chips.mode":"เรียนอย่างไร?","chat.chips.leave":"ฝากข้อความถึงฝ่ายรับสมัคร",
  "chat.chips.human":"คุยกับเจ้าหน้าที่","chat.human.intro":"ได้เลย ติดต่อทีมงานรับสมัครได้โดยตรงทางช่องทางนี้ (ปกติตอบภายในวันเดียวกัน):","chat.human.wechat":"WeChat {id} · แตะเพื่อคัดลอก","chat.human.line":"Line {id} · แตะเพื่อคัดลอก","chat.human.note":"กรุณาระบุ \u201cสอบถาม AMAS\u201d เมื่อแอดเพื่อน หรือฝากข้อความไว้ที่นี่ ทีมงานจะติดต่อกลับ",
  "chat.kb.apply":"กด「สมัครเข้าเรียน」เพื่อกรอกใบสมัครออนไลน์ (ประมาณ 3 นาที) หลังส่งแล้วฝ่ายรับสมัครจะติดต่อกลับเพื่อแนะนำขั้นตอนต่อไป หรือดาวน์โหลดใบสมัครฉบับเต็ม (Word) ได้ที่ศูนย์ทรัพยากร",
  "chat.kb.tuition":"ค่าเล่าเรียนคิดเป็นรายวิชา จ่ายทีละวิชา จำนวนเงินโปรดสอบถามฝ่ายรับสมัครโดยตรง ผู้เรียนที่มีข้อจำกัดทางการเงินสามารถขอส่วนลด ผ่อนชำระ หรือความช่วยเหลืออื่นได้","chat.kb.tuitionBtn":"ดูค่าเล่าเรียนและการช่วยเหลือ",
  "chat.kb.courses":"หลักสูตร B.Th มีวิชาบังคับ 35 วิชา (96 หน่วยกิต) ครอบคลุมศาสนศาสตร์ภาคปฏิบัติ พระคัมภีร์ ระบบ ประวัติศาสตร์ และภาษา พร้อมวิชาเลือก 13 วิชา และการฝึกภาคปฏิบัติ 11 รายการที่โรงเรียนตรวจรับรอง ระบบหน่วยกิต เรียนรายวิชา จบที่ 100 หน่วยกิต หลักสูตรปริญญาโทและเอกยังไม่เผยแพร่ โปรดติดต่อฝ่ายรับสมัคร","chat.kb.coursesBtn":"ดูรายวิชา",
  "chat.kb.programs":"หลักสูตรปริญญาเป็นระบบหน่วยกิต เรียนรายวิชา: B.Th (จบ 100 หน่วยกิต)·G.Dip·M.Div·D.Min B.Th รุ่นปี 2026 เปิดเรียนแล้วตั้งแต่ตุลาคม และยังเปิดรับสมัครอยู่ หน่วยกิตของปริญญาโทและเอกยังไม่เผยแพร่ ส่วนหลักสูตรประกาศนียบัตรและอบรมยังไม่เปิดรับสมัครในขณะนี้ หากสนใจโปรดติดต่อฝ่ายรับสมัคร","chat.kb.programsBtn":"ดูหลักสูตร",
  "chat.kb.mode":"เรียนแบบยืดหยุ่นออนไลน์ + ออนไซต์: เน้นเรียนออนไลน์ พร้อมสนับสนุนให้เข้าร่วมการฝึกสาวกและภาคปฏิบัติที่เชียงใหม่ B.Th รุ่นปี 2026 เปิดเรียนแล้วตั้งแต่ตุลาคม 2026 และยังรับสมัครอยู่",
  "chat.kb.contact":"ติดต่อเราได้ทางช่องทางต่อไปนี้:","chat.kb.contactEmpty":"ช่องทางติดต่อจะประกาศเร็ว ๆ นี้ ตอนนี้ฝากข้อความที่นี่ หรือใช้แบบฟอร์มสอบถามท้ายหน้าได้เลย",
  "chat.kb.location":"ศูนย์การศึกษาตั้งอยู่ที่เชียงใหม่ ประเทศไทย พร้อมการเรียนออนไลน์",
  "chat.kb.video":"เรามีวิดีโอแนะนำวิทยาลัย กดเพื่อรับชมได้",
  "chat.leave.askName":"ยินดีส่งต่อให้ครับ/ค่ะ ขอทราบชื่อของคุณ?","chat.leave.askContact":"ฝากช่องทางติดต่อ (WeChat / อีเมล / โทรศัพท์ ได้ทั้งหมด):","chat.leave.askContent":"ต้องการบอกอะไรกับฝ่ายรับสมัคร? พิมพ์ข้อความได้เลย:",
  "chat.leave.done":"ส่งข้อความแล้ว ฝ่ายรับสมัครจะติดต่อกลับโดยเร็ว มีคำถามอื่นอีกไหมครับ/คะ?","chat.leave.doneDemo":"บันทึกข้อความแล้ว (โหมดสาธิต) มีคำถามอื่นอีกไหม?","chat.leave.fail":"ขออภัย เซิร์ฟเวอร์ปฏิเสธข้อความนี้ จึงยังไม่ได้ส่ง ข้อมูลยังอยู่ครบ ส่งใหม่ได้เลย","chat.leave.unsure":"ไม่ได้รับการตอบกลับจากเซิร์ฟเวอร์ จึงยืนยันไม่ได้ว่าข้อความนี้ส่งถึงหรือไม่ ข้อมูลยังอยู่ครบและส่งใหม่ได้ แต่หากฝ่ายรับสมัครได้รับแล้ว การส่งใหม่จะกลายเป็นฉบับที่สอง","chat.leave.resend":"ส่งข้อความนี้อีกครั้ง","chat.leave.useForm":"ใช้แบบฟอร์มใบสมัคร",
  "brand.sub":"วิทยาลัยพระคริสตธรรม · สาขาเชียงใหม่","brand.zoom":"ดูตราวิทยาลัยขนาดใหญ่","brand.sealSub":"AMAS วิทยาลัยพระคริสตธรรม · ประเทศไทย",
  "announce.brand":"AMAS วิทยาลัยพระคริสตธรรม · สาขาเชียงใหม่","announce.verse":"“เราจะใช้ผู้ใดไป และผู้ใดจะไปแทนเรา” “ข้าพระองค์อยู่นี่ ขอทรงใช้ข้าพระองค์เถิด” — อิสยาห์ 6:8","announce.moto":"เตรียมสาวกวันนี้ · ส่งผู้รับใช้ในวันพรุ่งนี้","announce.hot":"รับสมัคร B.Th รุ่นปี 2026","announce.link":"ดูข้อมูลการรับสมัคร →",
  "nav.home":"หน้าแรก","nav.about":"เกี่ยวกับเรา","nav.courses":"รายวิชา","nav.admissions":"การรับสมัคร","nav.tuition":"ค่าเล่าเรียน","nav.life":"ชีวิตในวิทยาลัย","nav.resources":"ศูนย์ทรัพยากร","nav.contact":"ติดต่อเรา",
  "actions.apply":"สมัครเข้าเรียน","actions.login":"เข้าสู่ระบบ","actions.video":"ชมวิดีโอแนะนำ","actions.applyNow":"สมัครเลย","actions.download":"ดาวน์โหลด ↓","actions.view":"ดู →","actions.fill":"กรอก →","actions.skip":"ข้ามไปเนื้อหาหลัก","actions.backToTop":"↑ ขึ้นบน","actions.close":"ปิด","actions.sending":"กำลังส่ง…",
  "a11y.themeToNight":"สลับเป็นโหมดกลางคืน","a11y.themeToDay":"สลับเป็นโหมดกลางวัน","a11y.themeNight":"โหมดกลางคืน","a11y.themeDay":"โหมดกลางวัน","a11y.langSwitch":"เปลี่ยนภาษา (ปัจจุบันภาษาไทย)","a11y.announcePause":"หยุดข้อความประกาศชั่วคราว","a11y.announceResume":"เล่นข้อความประกาศต่อ","a11y.openMenu":"เปิดเมนู","a11y.closeMenu":"ปิดเมนู",
  "toast.themeNight":"สลับเป็นโหมดกลางคืนแล้ว","toast.themeDay":"สลับเป็นโหมดกลางวันแล้ว","toast.applied":"ส่งใบสมัครแล้ว","toast.appliedDemo":"ส่งใบสมัครแล้ว (สาธิต)","toast.inquiry":"ส่งคำถามแล้ว","toast.inquiryDemo":"ส่งคำถามแล้ว (สาธิต)","toast.failed":"ส่งไม่สำเร็จ โปรดลองใหม่ภายหลัง","toast.timeout":"หมดเวลารอ — โปรดดูคำอธิบายในหน้าต่าง","toast.downloaded":"ดาวน์โหลดไฟล์ตัวอย่างแล้ว","resources.unavailable":"ขณะนี้ยังดาวน์โหลด \u201c{name}\u201d ไม่ได้","resources.notReady":"ยังไม่มีไฟล์ฉบับทางการของ \u201c{name}\u201d","resources.unavailableHint":"คุณสามารถติดต่อฝ่ายรับสมัครเพื่อขอไฟล์ หรือส่งใบสมัครออนไลน์ไว้ก่อน แล้วเราจะติดต่อกลับ","resources.checking":"กำลังตรวจสอบ \u201c{name}\u201d\u2026","resources.timeout":"ตรวจสอบ \u201c{name}\u201d หมดเวลา","resources.timeoutHint":"เครือข่ายอาจช้า ไม่ได้แปลว่าไม่มีไฟล์ กรุณาลองอีกครั้ง หากยังไม่สำเร็จให้ติดต่อฝ่ายรับสมัคร","resources.retry":"ลองอีกครั้ง","resources.contactLink":"ติดต่อฝ่ายรับสมัคร","resources.applyLink":"สมัครออนไลน์",
  "meta.credits":"{n} หน่วยกิต","hero.title":"วิทยาลัยพระคริสตธรรมเอเชียมิชชัน","hero.sub":"ASIA MISSIONARY ASSOCIATION SEMINARY","hero.verse":"เหตุฉะนั้น ท่านทั้งหลายจงออกไปและนำชนทุกชาติมาเป็นสาวก","hero.verseRef":"— มัทธิว 28:19",
  "hero.ai.title":"ศาสนศาสตร์เฉพาะบุคคล · ดูสถานะการเติบโตแห่งความเชื่อใน 3 นาที","hero.ai.sub":"10 ข้อ · 5 ตัวชี้วัด · หนึ่งก้าวถัดไป · โปรไฟล์ฉบับเต็มในแอป AMAS","hero.ai.go":"เริ่มสำรวจ →",
  "herometa.program":"หลักสูตร","herometa.programVal":"ศาสนศาสตรบัณฑิต B.Th","herometa.startVal":"รุ่น ต.ค. เปิดเรียนแล้ว\nรุ่น พ.ย. รับสมัคร","herometa.start":"รุ่นปี 2026","herometa.mode":"การเรียน","herometa.modeVal":"ออนไลน์ + ออนไซต์",
  "accred.more":"ดูรายละเอียดการรับรอง →","accred.title":"การรับรองทางวิชาการ","accred.intro":"หลักสูตรปริญญาต่อไปนี้ของ AMAS ผ่านการประเมินรับรองจาก Asia Theological Association (ATA)","accred.bthName":"ศาสนศาสตรบัณฑิต Bachelor of Theology (B.Th.)","accred.mdivName":"ศาสนศาสตรมหาบัณฑิต Master of Divinity (M.Div.)","accred.dminName":"ศาสนศาสตรดุษฎีบัณฑิต Doctor of Ministry (D.Min.)","accred.bthNote":"รับรองโดย Asia Theological Association (ATA)","accred.note":"การรับรอง ATA ใช้กับหลักสูตรปริญญาที่ระบุข้างต้น ขอบเขตและอายุการรับรองเป็นไปตามเอกสารรับรองที่ ATA ออกให้",
  "actions.consult":"สอบถามการสมัคร","actions.applyBth":"สมัคร B.Th",
  "band.status":"ขึ้นทะเบียนนักศึกษาโดยการพิจารณาของวิทยาลัยหลัก","band.mode":"เรียนออนไลน์ + ฝึกภาคปฏิบัติที่เชียงใหม่","band.adm":"รับสมัคร B.Th รุ่นปี 2026",
  "admissions.facts.startLabel":"เปิดเรียน","admissions.facts.startValue":"รุ่น ต.ค. เปิดเรียนแล้ว · รุ่น พ.ย. รับสมัคร","admissions.facts.feeLabel":"ค่าเล่าเรียน","admissions.facts.feeValue":"โปรดสอบถามฝ่ายรับสมัคร","admissions.facts.modeLabel":"รูปแบบ","admissions.facts.modeValue":"ออนไลน์ + ออนไซต์","admissions.facts.statusLabel":"สถานภาพ","admissions.facts.statusValue":"พิจารณาโดยวิทยาลัยหลัก",
  "admissions.consultBtn":"สอบถามก่อน 30 วินาที","admissions.applyBtn":"สมัครอย่างเป็นทางการ",
  "admissions.path.title1":"เพิ่งรู้จัก AMAS?","admissions.path.title2":"เริ่มจากการพูดคุยง่าย ๆ ก่อน","admissions.path.s1":"สอบถามด่วน","admissions.path.s1d":"ชื่อ + ช่องทางติดต่อ + เมือง + สิ่งที่อยากทราบ","admissions.path.s2":"พูดคุยกับฝ่ายรับสมัคร","admissions.path.s2d":"ยืนยันหลักสูตร สถานภาพ เวลา และความเหมาะสม","admissions.path.s3":"สมัครอย่างเป็นทางการ","admissions.path.s3d":"กรอกข้อมูลความเชื่อและการรับใช้ให้ครบถ้วน",
  "about.title":"AMAS วิทยาลัยพระคริสตธรรม<br>หยั่งรากในพระคัมภีร์ · มุ่งสู่โลกกว้าง","about.body":"เรามุ่งมั่นวางรากฐานบนความจริงแห่งพระคัมภีร์ ผสานวิสัยทัศน์ข้ามวัฒนธรรมกับการฝึกภาคปฏิบัติ เพื่อเตรียมผู้เรียนให้เป็นผู้ประกาศ ศิษยาภิบาล และมิชชันนารีที่สัตย์ซื่อ ดำเนินชีวิตตามข่าวประเสริฐและเป็นพยานถึงแผ่นดินของพระเจ้า","about.link":"ดูวิสัยทัศน์และพันธกิจของเรา",
  "pillars.bible.title":"พระคัมภีร์เป็นหลัก","pillars.bible.body":"ยึดมั่นสิทธิอำนาจของพระคัมภีร์ วางรากฐานความจริง สร้างความคิดทางศาสนศาสตร์และความเข้าใจฝ่ายวิญญาณที่มั่นคง",
  "pillars.practice.title":"เน้นภาคปฏิบัติ","pillars.practice.body":"ทฤษฎีคู่การปฏิบัติ ห้องเรียนคู่การรับใช้ เตรียมความสามารถที่ใช้ได้จริง",
  "pillars.mission.title":"วิสัยทัศน์มิชชัน","pillars.mission.body":"มองไปทั่วโลก เตรียมพร้อมข้ามวัฒนธรรม ตอบสนองพระมหาบัญชา",
  "pillars.life.title":"หล่อหลอมชีวิต","pillars.life.body":"ให้ความสำคัญกับชีวิตฝ่ายวิญญาณและอุปนิสัย เป็นคนงานที่ถูกพระทัยพระเจ้า",
  "stats.courses":"วิชา B.Th · บังคับ 35 + เลือก 13","stats.flex.title":"เรียนยืดหยุ่น","stats.flex.body":"เรียนออนไลน์และออนไซต์ควบคู่กัน","stats.global.title":"มุมมองระดับโลก","stats.global.body":"การเรียนรู้ข้ามวัฒนธรรมและเครือข่ายมิชชัน","stats.team.title":"คณาจารย์ศิษยาภิบาล","stats.team.body":"ศิษยาภิบาลและอาจารย์ผู้มากประสบการณ์ร่วมเดินไปด้วยกัน","stats.year":"เริ่มรับสมัคร B.Th รุ่นปี 2026",
  "mission.aria":"วิสัยทัศน์และพันธกิจ","mission.title":"ไม่ใช่แค่เรียนจบหลักสูตร<br>แต่ถูกเตรียมเพื่อการรับใช้","mission.desc":"เรานำการศึกษาศาสนศาสตร์กลับสู่คริสตจักร ครอบครัว ที่ทำงาน และสนามมิชชันจริง ให้ความรู้ ชีวิต และการกระทำเชื่อมโยงกัน",
  "mission.vision.0":"สร้างศิษยาภิบาลและมิชชันนารีที่ถูกเตรียมด้วยพระวจนะและฤทธิ์เดชของพระวิญญาณบริสุทธิ์","mission.vision.1":"ก่อตั้งศูนย์มิชชันที่ถูกเตรียมด้วยพระวจนะและพระวิญญาณในประเทศต่าง ๆ ของเอเชีย","mission.vision.2":"ก่อตั้งโรงเรียนศาสนศาสตร์ที่เน้นพระคัมภีร์และการปฏิบัติในเอเชีย เพื่อสร้างศิษยาภิบาลและคนงานท้องถิ่น",
  "mission.items.0.title":"หยั่งรากในความจริง","mission.items.0.body":"วางรากฐานการตีความพระคัมภีร์และศาสนศาสตร์ที่เชื่อถือได้","mission.items.1.title":"หล่อหลอมชีวิต","mission.items.1.body":"เน้นวินัยฝ่ายวิญญาณ ความสัมพันธ์ในชุมชน และการเติบโตของอุปนิสัย","mission.items.2.title":"ฝึกภาคปฏิบัติ","mission.items.2.body":"เปลี่ยนสิ่งที่เรียนเป็นความสามารถในการเทศนา การเลี้ยงดู การสร้างสาวก และการรับใช้","mission.items.3.title":"ตอบสนองพันธกิจ","mission.items.3.body":"กล้าประกาศข่าวประเสริฐ พร้อมมุมมองและความสามารถในการมิชชันข้ามวัฒนธรรม",
  "courseCards.0.title":"ภาพรวมพระกิตติคุณทั้งสี่","courseCards.0.body":"โครงสร้างโดยรวมของพระกิตติคุณทั้งสี่ คำพยานถึงพระคริสต์ และการอ่านเปรียบเทียบ","courseCards.1.title":"มัทธิว","courseCards.1.body":"ศึกษาข่าวสารแห่งอาณาจักร กษัตริย์พระคริสต์และวิถีสาวก","courseCards.2.title":"มาระโก","courseCards.2.body":"ติดตามพระคริสต์ผู้รับใช้สู่หนทางกางเขน","courseCards.3.title":"ลูกา","courseCards.3.body":"พระผู้ช่วยผู้แสวงหาคนหลง และข่าวประเสริฐเพื่อทุกชนชาติ","courseCards.4.title":"ยอห์น","courseCards.4.body":"รู้จักพระเยซูและพระราชกิจ เพื่อได้ชีวิตโดยเชื่อในพระนาม","courseCards.5.title":"กิจการ","courseCards.5.body":"ติดตามคริสตจักรยุคแรก ข่าวประเสริฐจากเยรูซาเล็มถึงสุดปลายแผ่นดินโลก","courseCards.6.title":"โรม","courseCards.6.body":"ศึกษาอย่างเป็นระบบเรื่องการชอบธรรมโดยความเชื่อและชีวิตใหม่","courseCards.7.title":"1 โครินธ์","courseCards.7.body":"ระเบียบคริสตจักร ศาสนศาสตร์กางเขน และการสร้างชุมชน","courseCards.8.title":"2 โครินธ์","courseCards.8.body":"การปลอบโยนและฤทธิ์ของพระเจ้าในความอ่อนแอ และพันธกิจผู้รับใช้","courseCards.9.title":"กาลาเทีย","courseCards.9.body":"ยึดมั่นข่าวประเสริฐแห่งพระคุณและเสรีภาพในพระวิญญาณ","courseCards.10.title":"เอเฟซัส","courseCards.10.body":"ความล้ำลึกของคริสตจักรในฐานะพระกายพระคริสต์และชีวิตใหม่","courseCards.11.title":"ฟีลิปปี","courseCards.11.body":"ความชื่นชมยินดีและความถ่อมใจ โดยมีพระคริสต์เป็นสมบัติล้ำค่า","courseCards.12.title":"โคโลสี","courseCards.12.body":"ความยิ่งใหญ่และความบริบูรณ์ของพระคริสต์เหนือปรัชญาอันว่างเปล่า","courseCards.13.title":"1–2 เธสะโลนิกา","courseCards.13.body":"การเสด็จกลับมาของพระคริสต์ การเป็นขึ้นจากตาย ความหวัง การเฝ้าระวังและความอดทน","courseCards.14.title":"1 ทิโมธี","courseCards.14.body":"การปกครองคริสตจักร ตำแหน่งผู้นำ และการรักษาหลักคำสอนที่ถูกต้อง","courseCards.15.title":"2 ทิโมธี","courseCards.15.body":"คำสั่งเสียของเปาโล: สัตย์ซื่อจนถึงที่สุดและส่งต่อข่าวประเสริฐ","courseCards.16.title":"ทิตัส","courseCards.16.body":"สร้างคริสตจักรที่แข็งแรงและชีวิตที่สอดคล้องกับคำสอนที่ถูกต้อง","courseCards.17.title":"ฟีเลโมน","courseCards.17.body":"จดหมายสั้นที่แสดงว่าข่าวประเสริฐเปลี่ยนความสัมพันธ์อย่างไร","courseCards.18.title":"ฮีบรู","courseCards.18.body":"พระคริสต์มหาปุโรหิตผู้ประเสริฐกว่า ยึดความหวังที่เราสารภาพ","courseCards.19.title":"ยากอบ","courseCards.19.body":"ความเชื่อที่มีการกระทำ: ปัญญา คำพูด และความยำเกรงในชีวิตประจำวัน","courseCards.20.title":"1 เปโตร","courseCards.20.body":"ชนชาติบริสุทธิ์ผู้อาศัยชั่วคราว หวังในศักดิ์ศรีท่ามกลางความทุกข์","courseCards.21.title":"2 เปโตร","courseCards.21.body":"เติบโตในความรู้แท้และระวังผู้สอนเท็จ","courseCards.22.title":"1 ยอห์น","courseCards.22.body":"ความมั่นใจในชีวิตนิรันดร์ ดำเนินในความสว่าง ความจริง และความรัก","courseCards.23.title":"2 ยอห์น","courseCards.23.body":"รักในความจริงและระวังผู้ล่อลวง","courseCards.24.title":"3 ยอห์น","courseCards.24.body":"การต้อนรับ การร่วมงาน และการเลียนแบบสิ่งดี","courseCards.25.title":"ยูดา","courseCards.25.body":"ต่อสู้เพื่อความเชื่อที่ทรงมอบให้ธรรมิกชนครั้งเดียวเป็นพอ","courseCards.26.title":"วิวรณ์","courseCards.26.body":"วรรณกรรมวิวรณ์ ความหวังสุดท้าย และชัยชนะของคริสตจักร","courseCards.27.title":"ปฐมกาล","courseCards.27.body":"การทรงสร้าง การล้มลง และจุดเริ่มต้นแห่งการไถ่","courseCards.28.title":"ผู้วินิจฉัย","courseCards.28.body":"การช่วยกู้อันสัตย์ซื่อของพระเจ้าในยุคที่ต่างคนต่างทำตามใจ","courseCards.29.title":"ภาพรวมพระคัมภีร์","courseCards.29.body":"โครงสร้าง เส้นเรื่อง และแนวการไถ่ของพระคัมภีร์ทั้งเล่ม","courseCards.30.title":"ภูมิศาสตร์พระคัมภีร์","courseCards.30.body":"อ่านเรื่องราวพระคัมภีร์ผ่านภูมิประเทศและสถานที่","courseCards.31.title":"วิธีทำเครื่องหมายศึกษาพระคัมภีร์","courseCards.31.body":"เทคนิคทำเครื่องหมายและอุปนัยเพื่อการศึกษาส่วนตัวที่มั่นคง","courseCards.32.title":"ศาสนศาสตร์แบบเล็งถึงการไถ่ในพันธสัญญาเดิม","courseCards.32.body":"ศึกษาแบบเล็งและสิ่งที่แบบเล็งชี้ไปถึงอย่างรอบคอบ ภายในพระคัมภีร์และประวัติศาสตร์แห่งการไถ่","courseCards.33.title":"นิกายคริสเตียนและแนวคิดทางศาสนศาสตร์","courseCards.33.body":"ธรรมเนียมหลักของคริสเตียน รากฐานร่วมกัน ความแตกต่างสำคัญ และความเป็นหนึ่งเดียว","courseCards.34.title":"ศาสนศาสตร์ระบบสำหรับฆราวาส","courseCards.34.body":"ภาพรวมหลักคำสอนเพื่อวางกรอบความเชื่อ","courseCards.35.title":"หลักสำคัญของศาสนศาสตร์อีแวนเจลิคัล","courseCards.35.body":"หลักคำสอนและจุดยืนสำคัญของความเชื่ออีแวนเจลิคัล","courseCards.36.title":"ศาสนศาสตร์เชิงบริบท","courseCards.36.body":"คิดและปฏิบัติความเชื่ออย่างซื่อตรงต่อพระคัมภีร์ในบริบทเอเชีย","courseCards.37.title":"คริสต์ศาสนศึกษา","courseCards.37.body":"หลักพระคัมภีร์สำหรับการศึกษาความเชื่อในคริสตจักรและครอบครัว","courseCards.38.title":"ศาสนศาสตร์ปฏิรูป (คาลวิน) และอีแวนเจลิคัล","courseCards.38.body":"ที่มา จุดร่วม และความต่างของสายปฏิรูปและอีแวนเจลิคัล","courseCards.39.title":"จริยศาสตร์คริสเตียน","courseCards.39.body":"ตอบประเด็นจริยธรรมร่วมสมัยด้วยหลักพระคัมภีร์","courseCards.40.title":"โลกทัศน์","courseCards.40.body":"แยกแยะโลกทัศน์ต่าง ๆ และสร้างมุมมองตามพระคัมภีร์","courseCards.41.title":"ศาสนาเปรียบเทียบ","courseCards.41.body":"เข้าใจศาสนาหลักและความเป็นเอกลักษณ์ของข่าวประเสริฐ","courseCards.42.title":"ความเข้าใจอิสลาม","courseCards.42.body":"ความเชื่ออิสลามและการประกาศข่าวประเสริฐแก่มุสลิม","courseCards.43.title":"ลัทธินอกรีตในจีน","courseCards.43.body":"แยกแยะคำสอนนอกรีตและรักษาความเชื่อที่บริสุทธิ์","courseCards.44.title":"พันธกิจผู้เชื่อใหม่","courseCards.44.body":"ช่วยผู้เชื่อใหม่หยั่งรากและเข้าร่วมคริสตจักรอย่างเป็นระบบ","courseCards.45.title":"หลักสูตรผู้เชื่อใหม่","courseCards.45.body":"การเขียนและใช้สื่อเลี้ยงดูผู้เชื่อใหม่","courseCards.46.title":"พื้นฐานชีวิตคริสเตียน","courseCards.46.body":"ฝึกความเชื่อ ความยำเกรง และการเป็นพยานในชีวิตประจำวัน","courseCards.47.title":"ชีวิตแห่งความมั่นใจ","courseCards.47.body":"ความมั่นใจในความรอดและความเชื่อที่มั่นคงมีความหวัง","courseCards.48.title":"ชีวิตสาวก","courseCards.48.body":"ติดตามพระคริสต์ในฐานะสาวกด้วยจังหวะชีวิตที่มั่นคง","courseCards.49.title":"การอธิษฐานและชีวิตเฝ้าเดี่ยว","courseCards.49.body":"การอธิษฐานที่มีฤทธิ์และจังหวะเฝ้าเดี่ยวที่มั่นคง","courseCards.50.title":"พิธีนมัสการ","courseCards.50.body":"ความหมายตามพระคัมภีร์ของการนมัสการและการจัดลำดับพิธี","courseCards.51.title":"วิธีประกาศข่าวประเสริฐ","courseCards.51.body":"ข่าวสาร วิธีการ และการติดตามผลในการประกาศ","courseCards.52.title":"นิมิตและพันธกิจ","courseCards.52.body":"พันธกิจของคริสตจักร นิมิตฝ่ายวิญญาณ และทิศทางการรับใช้","courseCards.53.title":"การดำเนินกลุ่มย่อย","courseCards.53.body":"สร้าง นำ และทวีคูณกลุ่มย่อยที่แข็งแรง","courseCards.54.title":"สงครามฝ่ายวิญญาณ","courseCards.54.body":"หลักพระคัมภีร์เรื่องสงครามฝ่ายวิญญาณและยุทธภัณฑ์ของพระเจ้า","courseCards.55.title":"การเยียวยาภายในด้วยพระวจนะ","courseCards.55.body":"พระคัมภีร์ การอธิษฐาน อัตลักษณ์ การฟื้นฟูความสัมพันธ์ และชีวิตที่ถูกสร้างใหม่","courseCards.56.title":"เทศนศาสตร์","courseCards.56.body":"จากการตีความสู่การเรียบเรียง เทศนาอย่างซื่อสัตย์และชัดเจน","courseCards.57.title":"ฝึกเทศนา","courseCards.57.body":"ฝึกฝนการเทศนาบนธรรมาสน์จริง","courseCards.58.title":"การนำนมัสการ","courseCards.58.body":"หลักและทักษะการนำนมัสการที่ประชุม","courseCards.59.title":"การให้คำปรึกษาอภิบาล","courseCards.59.body":"การฟัง การให้คำปรึกษา และการเดินเคียงข้างฝ่ายวิญญาณ","courseCards.60.title":"การบริหารคริสตจักร","courseCards.60.body":"การปกครอง การทำงานเป็นทีม และการวางแผนพันธกิจ","courseCards.61.title":"การศึกษารวีวารศึกษา","courseCards.61.body":"แนวคิดและการปฏิบัติรวีวารศึกษาสำหรับเด็กและเยาวชน","courseCards.62.title":"วัฒนธรรมอิสราเอล","courseCards.62.body":"ประวัติศาสตร์และวัฒนธรรมอิสราเอลเบื้องหลังพระคัมภีร์","courseCards.63.title":"ประวัติศาสตร์คริสตจักรโลก","courseCards.63.body":"สองพันปีของคริสตจักรและมรดกฝ่ายวิญญาณ","courseCards.64.title":"ประวัติศาสตร์คริสตจักรจีนและรากฐานความเชื่อ","courseCards.64.body":"ประวัติศาสตร์คริสตจักรจีน การสืบทอดความเชื่อ และการยืนหยัดในบริบทของตน","courseCards.65.title":"ภาษากรีก","courseCards.65.body":"พื้นฐานภาษากรีกพันธสัญญาใหม่เพื่ออ่านต้นฉบับ","courseCards.66.title":"ภาษาฮีบรู","courseCards.66.body":"พื้นฐานภาษาฮีบรูพันธสัญญาเดิม","courseCards.67.title":"ปัญญาประดิษฐ์กับการอภิบาล","courseCards.67.body":"ใช้เครื่องมือ AI อย่างชาญฉลาดในการเตรียมเทศนา การดูแล และการบริหารพันธกิจ",
  "courses.filters.nt":"พระธรรมพันธสัญญาใหม่","courses.filters.ot":"พระธรรมพันธสัญญาเดิม","courses.filters.tools":"ภาษาและเครื่องมือ",
  "courses.title":"รายวิชา","courses.desc":"หลักสูตร B.Th: วิชาบังคับ 35 วิชา วิชาเลือก 13 วิชา และการฝึกภาคปฏิบัติ 11 รายการ — ระบบหน่วยกิต เรียนรายวิชา จบที่ 100 หน่วยกิต","courses.filterGroup":"กรองรายวิชา","courses.levelGroup":"กรองตามระดับปริญญา","courses.byLevel":"ระดับปริญญา","courses.note.all":"B.Th: วิชาบังคับ 35 วิชา · 96 หน่วยกิต พร้อมวิชาเลือก 13 วิชาและการฝึกภาคปฏิบัติ 11 รายการ จบที่ 100 หน่วยกิต","courses.note.bth":"B.Th: วิชาบังคับ 35 วิชา · 96 หน่วยกิต พร้อมวิชาเลือก 13 วิชาและการฝึกภาคปฏิบัติ 11 รายการ จบที่ 100 หน่วยกิต","courses.note.mdiv":"หลักสูตร M.Div และหน่วยกิตรายวิชายังอยู่ระหว่างการจัดทำ จึงยังไม่แสดงหน่วยกิต","courses.note.dmin":"หลักสูตร D.Min และหน่วยกิตรายวิชายังอยู่ระหว่างการจัดทำ จึงยังไม่แสดงหน่วยกิต","courses.note.none":"วิชาเหล่านี้ยังไม่ได้จัดเข้าหลักสูตรปริญญาใด","courses.byCategory":"หมวดวิชา","courses.levels.all":"ทุกระดับ","courses.levels.bth":"ปริญญาตรี B.Th","courses.levels.mdiv":"ปริญญาโท M.Div","courses.levels.dmin":"ปริญญาเอก D.Min","courses.levels.none":"วิชาอื่น ๆ","courses.credits":"{n} หน่วยกิต","courses.ctaNote":"รอบเปิดเรียน ระยะเวลาศึกษา และเงื่อนไขการสมัคร กรุณาสอบถามฝ่ายรับสมัคร","courses.ctaAdmissions":"ดูข้อมูลการรับสมัคร","courses.filters.all":"ทั้งหมด","courses.filters.bible":"พื้นฐานและการศึกษาพระคัมภีร์","courses.filters.theology":"ศาสนศาสตร์และความคิด","courses.filters.ministry":"ศาสนศาสตร์ภาคปฏิบัติและการอภิบาล","courses.searchLabel":"ค้นหาด้วยชื่อวิชาหรือรหัสวิชา","courses.searchPlaceholder":"ค้นหาชื่อวิชาหรือรหัส…","courses.searchClear":"ล้างการค้นหา","courses.noResult":"ไม่พบรายวิชาที่ตรงกับ “{q}” ลองใช้คำอื่น หรือล้างการค้นหาเพื่อดูทั้งหมด","courses.count":"แสดง {n} รายวิชา","courses.more":"ดูรายวิชาทั้งหมด (อีก {n} วิชา)","courses.less":"ย่อรายการวิชา",
  "programs.title":"หลักสูตร","programs.desc":"ระบบหน่วยกิต เรียนและชำระรายวิชา: จากปริญญาตรีถึงปริญญาเอก ครบหน่วยกิตก็จบการศึกษา เปิดรับ B.Th รุ่นปี 2026 สอบถามเพิ่มเติมได้",
  "programs.degree.title":"หลักสูตรปริญญา","programs.degree.sub":"เรียนรายวิชาแบบหน่วยกิต ครบตามกำหนดก็จบ ทะเบียนนักศึกษาตรวจสอบโดย AMAS สำนักงานใหญ่","programs.equip.title":"ประกาศนียบัตรและการอบรม","programs.equip.sub":"การอบรมระยะสั้นสำหรับศิษยาภิบาลและฆราวาส",
  "programs.items.laycert.badge":"ใบรับรอง","programs.items.laycert.name":"หลักสูตรผู้นำฆราวาส","programs.items.laycert.desc":"36 หน่วยกิต · เรียนเข้ม 10 วันทุก 3 เดือน · ครบหน่วยกิตรับใบสำเร็จ","programs.items.pdip.badge":"ประกาศนียบัตร","programs.items.pdip.name":"ประกาศนียบัตรการฝึกศิษยาภิบาล","programs.items.pdip.desc":"60 หน่วยกิต · เรียนออนไลน์รายวิชา · รับใบสำเร็จ","application.programs.laycert":"หลักสูตรผู้นำฆราวาส","application.programs.pdip":"ประกาศนียบัตรศิษยาภิบาล",
  "programs.items.bth.name":"ศาสนศาสตรบัณฑิต","programs.items.bth.desc":"รุ่น ต.ค. เปิดเรียนแล้ว · รุ่น พ.ย. รับสมัคร · 100 หน่วยกิต · เรียนรายวิชา ออนไลน์ + ออนไซต์",
  "programs.items.gdip.name":"ปริญญาโทศึกษาพันธกิจ (G.Dip)","programs.items.gdip.desc":"เรียนรายวิชา · ต่อยอด M.Div",
  "programs.items.mdiv.name":"ศาสนศาสตรมหาบัณฑิต","programs.items.mdiv.desc":"เรียนรายวิชา · การเตรียมศาสนศาสตร์และศิษยาภิบาลเต็มรูปแบบ",
  "programs.items.dmin.name":"ดุษฎีบัณฑิตศาสนศาสตร์","programs.items.dmin.desc":"D.Min · วิจัยและปฏิบัติ (รวมวิทยานิพนธ์)",
  "programs.items.pastor.badge":"อบรม","programs.items.pastor.name":"อบรมศิษยาภิบาล","programs.items.pastor.desc":"การเตรียมและฟื้นฟูอย่างต่อเนื่องสำหรับศิษยาภิบาลปัจจุบัน",
  "programs.items.preaching.badge":"เทศนา","programs.items.preaching.name":"โรงเรียนเทศนา","programs.items.preaching.desc":"ฝึกเข้มข้นตั้งแต่การตีความจนถึงการเทศนา",
  "programs.items.missionary.badge":"มิชชัน","programs.items.missionary.name":"อบรมมิชชันนารี","programs.items.missionary.desc":"การแยกแยะการทรงเรียกและเตรียมการส่งออกเพื่อพันธกิจข้ามวัฒนธรรม",
  "programs.note":"รอบเปิดเรียน ระยะเวลาเรียน และคุณสมบัติผู้สมัครของแต่ละหลักสูตร โปรดสอบถามผ่าน「สมัครเข้าเรียน」หรือช่องทางติดต่อฝ่ายรับสมัคร",
  "nav.programs":"หลักสูตร",
  "digital.title":"แคมปัสดิจิทัล","digital.desc":"วิทยาลัยกำลังสร้างแพลตฟอร์มการเรียนของตนเอง เชื่อมรายวิชา ทรัพยากร และชุมชนไว้ที่เดียว",
  "digital.items.0.title":"ห้องเรียนทางไกล","digital.items.0.body":"รวมวิชาที่กำลังเรียน ไลฟ์บรรยาย และวิดีโอย้อนหลังไว้ที่เดียว เหมาะกับการเรียนต่อเนื่องบนมือถือ",
  "digital.items.1.title":"ทรัพยากรห้องสมุด","digital.items.1.body":"เอกสาร เสียง และงานวิจัยปรากฏพร้อมกันในห้องสมุดและหน้ารายวิชา ลดการค้นหาไปมา",
  "digital.items.2.title":"ชุมชนศิษย์เก่า","digital.items.2.body":"การสนทนา อธิษฐานเผื่อ ฟีดแบ็กจากพี่เลี้ยง และห้องเสียง เชื่อมการเรียนกับชีวิตชุมชน",
  "digital.ai.cta":"สำรวจด่วน 3 นาที","digital.ai.ctaNote":"โปรไฟล์การเติบโตฉบับเต็ม (12 แนวโน้มการรับใช้ วัดแยก 4 ชั้น) สร้างในแอป AMAS",
  "digital.app.web":"เปิดเว็บแอป",
  "digital.ai.title":"ศาสนศาสตร์เฉพาะบุคคล · AI","digital.ai.quote":"\u201cไม่ใช่ทุกคนต้องเริ่มจากวิชาเดียวกัน\u201d","digital.ai.body":"AI จะสนทนาเพื่อประเมินความเชื่อ ความรู้พระคัมภีร์ ศาสนศาสตร์ ชีวิต และบริบทการรับใช้ของคุณ สร้างโปรไฟล์การเติบโต และออกแบบเส้นทางการเตรียมเฉพาะคุณ พร้อมประเมินและปรับต่อเนื่องจนคุณถูกส่งออกไปรับใช้จริง","digital.ai.f0":"รู้จักคุณ","digital.ai.f1":"ประเมิน","digital.ai.f2":"โปรไฟล์","digital.ai.f3":"เส้นทางเฉพาะ","digital.ai.f4":"ปรับต่อเนื่อง","digital.items.3.title":"ทดลองเรียน","digital.items.3.body":"ฟังคอร์สเปิดฟรีที่คัดสรรก่อนตัดสินใจสมัคร","digital.items.4.title":"เส้นทางการเรียน","digital.items.4.body":"เห็นบันไดจากประกาศนียบัตรถึงดุษฎีบัณฑิตในภาพเดียว","digital.items.5.title":"ปรึกษาออนไลน์","digital.items.5.body":"ประกาศ ถาม-ตอบ และคำปรึกษาการสมัคร อยู่ในมือคุณ",
  "digital.note.label":"กำลังพัฒนา: ","digital.note.body":"แอปการเรียนอยู่ระหว่างทดสอบภายใน เปิดตัวเมื่อใดจะมีลิงก์ดาวน์โหลดที่นี่",
  "admissions.title":"รับสมัคร B.Th รุ่นปี 2026","admissions.desc":"เส้นทางการศึกษาศาสนศาสตร์ที่ยืดหยุ่นและเน้นปฏิบัติ สำหรับผู้ที่ตั้งใจรับการเตรียม เติบโตต่อเนื่อง และร่วมรับใช้","tuition.title":"ค่าเล่าเรียนและการช่วยเหลือ","tuition.motto":"ให้ทุกคนที่ปรารถนารับการเตรียม มีหนทางเรียนต่อไปได้","tuition.mode":"เรียนรายวิชา · จ่ายรายวิชา",
  "tuition.p1":"AMAS ใช้ระบบเรียนรายวิชา จ่ายรายวิชา ผู้เรียนเลือกวิชาตามความก้าวหน้าของตน ไม่ต้องจ่ายทั้งเทอมหรือทั้งปีในครั้งเดียว ทำให้วางแผนเรียนได้ยืดหยุ่นและลดภาระการเงิน จำนวนค่าเล่าเรียนโปรดสอบถามฝ่ายรับสมัครโดยตรง",
  "tuition.p2":"เราเชื่อว่าการเตรียมด้านศาสนศาสตร์ต้องการความทุ่มเทของผู้เรียน และมีต้นทุนการสอนที่วิทยาลัย อาจารย์ และทีมรับใช้ร่วมกันแบกรับ การชำระค่าเล่าเรียนตามปกติจึงเป็นทั้งความมุ่งมั่นต่อการเรียนและการสนับสนุนพันธกิจการสอน",
  "tuition.v1":"“เพราะว่าถ้ามีใจพร้อมอยู่แล้ว พระเจ้าก็พอพระทัยที่จะทรงรับตามที่เขามีอยู่ ไม่ใช่ตามที่เขาไม่มี”","tuition.v1ref":"—— 2 โครินธ์ 8:12",
  "tuition.p3":"ดังนั้น ความยากลำบากทางการเงินไม่ควรเป็นอุปสรรคต่อการรับการเตรียมด้านศาสนศาสตร์ ผู้เรียนที่มีข้อจำกัดจริงแต่ตั้งใจเรียน สามารถแจ้งสถานการณ์กับฝ่ายรับสมัครหรือฝ่ายวิชาการ วิทยาลัยจะพิจารณาเป็นรายบุคคลเพื่อให้ส่วนลด ผ่อนชำระ หรือการช่วยเหลืออื่นตามความเหมาะสม",
  "tuition.p4":"หลักการของเราไม่ใช่แค่ “ลดค่าเล่าเรียน” แต่คือช่วยให้ทุกคนที่ตั้งใจเรียนจริง พบหนทางที่จะรับการเตรียมต่อไปได้",
  "tuition.v2":"“ส่วนผู้ที่รับคำสอน จงแบ่งสิ่งดีทุกอย่างให้แก่ผู้ที่สอนตน”","tuition.v2ref":"—— กาลาเทีย 6:6",
  "tuition.p5":"AMAS ปรารถนาสร้างวัฒนธรรมการเรียนที่ดี ผู้ที่มีกำลังชำระค่าเล่าเรียนตามปกติ ผู้ที่ลำบากได้รับความช่วยเหลือ และผู้ที่มีเหลือสามารถ<a href=\"#giving\">ถวาย</a>เพื่อสนับสนุนผู้เรียนคนอื่น",
  "tuition.ctaFee":"สอบถามค่าเล่าเรียน","tuition.ctaAid":"ขอรับการช่วยเหลือ",
  "tuition.pr.title":"หลักการค่าเล่าเรียน","tuition.pr.0":"ค่าเล่าเรียนคิดเป็นรายวิชา จำนวนเงินโปรดสอบถามฝ่ายรับสมัคร","tuition.pr.1":"จ่ายรายวิชา ไม่ต้องจ่ายทั้งปีในครั้งเดียว","tuition.pr.2":"ผู้มีข้อจำกัดทางการเงินขอรับการพิจารณาและช่วยเหลือเป็นรายบุคคลได้","tuition.pr.3":"วิทยาลัยไม่ปฏิเสธผู้แสวงหาการเตรียมอย่างจริงจังเพียงเพราะเหตุผลทางการเงิน","tuition.pr.4":"ส่วนลด การผ่อนชำระ และการช่วยเหลือ กำหนดโดยการปรึกษาเป็นรายบุคคล",
  "life.title":"การเรียนไม่ได้เกิดขึ้นอย่างโดดเดี่ยว","life.desc":"ห้องเรียน การฝึกสาวก กลุ่มย่อย การรับใช้ในคริสตจักร และชีวิตจริง ร่วมกันประกอบเป็นการศึกษาศาสนศาสตร์","life.items.0.title":"พี่เลี้ยงเดินเคียงข้าง","life.items.0.body":"นอกห้องเรียน เราให้ความสำคัญกับการเดินเคียงข้างชีวิตและการแยกแยะทิศทาง","life.items.0.p0":"การเดินเคียงข้างและอธิษฐานเผื่อแบบตัวต่อตัวสม่ำเสมอ","life.items.0.p1":"การแยกแยะทิศทางการเรียนและการทรงเรียก","life.items.0.p2":"เครือข่ายฝ่ายวิญญาณร่วมกับศิษยาภิบาลผู้มากประสบการณ์","life.items.1.title":"เรียนเป็นกลุ่มย่อย","life.items.1.body":"เรียนลึกขึ้นผ่านการสนทนา กรณีศึกษา และการตอบสนองซึ่งกันและกัน","life.items.1.p0":"กลุ่มเรียนประจำ ดูแลกันและกัน","life.items.1.p1":"สนทนารายวิชา แบ่งปันกรณีศึกษา ตอบสนองกัน","life.items.1.p2":"ชีวิตสามัคคีธรรมออนไลน์ข้ามภูมิภาค","life.items.2.title":"รับใช้ภาคปฏิบัติ","life.items.2.body":"นำสิ่งที่เรียนไปสู่คริสตจักร ครอบครัว ที่ทำงาน และสนามมิชชัน","life.items.2.p0":"ตำแหน่งรับใช้ร่วมกับคริสตจักรท้องถิ่น","life.items.2.p1":"การฝึกประกาศ สร้างสาวก เยี่ยมเยียน ฯลฯ","life.items.2.p2":"การฝึกเข้มข้นและสัปดาห์ปฏิบัติที่เชียงใหม่","life.items.3.title":"นมัสการและภาวนา","life.items.3.body":"หยั่งรากในการนมัสการและอธิษฐาน ชีวิตมาก่อนการรับใช้","life.items.3.p0":"วินัยภาวนาและอธิษฐานสม่ำเสมอ","life.items.3.p1":"ร่วมนมัสการและรับใช้ในพิธีนมัสการ","life.items.3.p2":"สร้างความยำเกรงและอุปนิสัยในชุมชน",
  "life.rhythm.title":"จังหวะการเรียนรายสัปดาห์","life.rhythm.0":"เรียนออนไลน์และอ่านตามที่กำหนด","life.rhythm.1":"สนทนากลุ่มย่อยและตอบสนองกัน","life.rhythm.2":"ฝึกสาวกและเวลากับพี่เลี้ยง","life.rhythm.3":"รับใช้คริสตจักรและปฏิบัติในชีวิตจริง",
  "resources.title":"ศูนย์ทรัพยากร","resources.searchLabel":"ค้นหาทรัพยากร","resources.searchPlaceholder":"ค้นหา…","resources.count":"พบ {n} รายการ","resources.items.0":"คู่มือนักศึกษาใหม่","resources.items.1":"รายวิชา B.Th","resources.items.2":"ค่าเล่าเรียนและการช่วยเหลือ","resources.items.3":"สมัครออนไลน์ (ช่องทางด่วน)","resources.items.4":"ใบสมัครฉบับเต็ม (Word)","resources.items.5":"อัปโหลดใบสมัครที่กรอกแล้ว","actions.upload":"อัปโหลด ↑","upload.name":"ชื่อ","upload.contact":"ช่องทางติดต่อ (อีเมล / WeChat / โทรศัพท์)","upload.file":"เลือกใบสมัครที่กรอกแล้ว (Word หรือ PDF)","upload.submit":"อัปโหลดและส่ง","upload.note":"เอกสารจะส่งตรงถึงอีเมลฝ่ายรับสมัคร หลังส่งจะแสดงหน้ายืนยันในแท็บใหม่","upload.hint":"รองรับ Word หรือ PDF ไฟล์ละไม่เกิน {max}","upload.badType":"ไม่รองรับไฟล์ประเภทนี้ กรุณาอัปโหลดเป็น {types} ข้อมูลที่กรอกไว้ยังอยู่ครบ","upload.tooBig":"ไฟล์มีขนาด {size} เกินขีดจำกัด {max} กรุณาบีบอัดแล้วลองใหม่ หรือติดต่อฝ่ายรับสมัครโดยตรง ข้อมูลที่กรอกไว้ยังอยู่ครบ","upload.popupBlocked":"เบราว์เซอร์บล็อกหน้ายืนยัน กรุณาอนุญาตป๊อปอัปของเว็บไซต์นี้แล้วกดอัปโหลดอีกครั้ง ข้อมูลที่กรอกไว้ยังอยู่ครบ","upload.pending":"ส่งแบบฟอร์มเข้าช่องทางอัปโหลดแล้ว หน้านี้ไม่สามารถยืนยันได้ว่าส่งถึงหรือไม่ กรุณาตรวจสอบผลในหน้ายืนยันที่เพิ่งเปิดขึ้น หากไม่มีหน้ายืนยัน หรือไม่ขึ้นว่าสำเร็จ กรุณากลับมาลองใหม่ที่นี่ หรือติดต่อฝ่ายรับสมัครโดยตรง ข้อมูลที่กรอกไว้ยังอยู่ครบ",
  "courses.filters.history":"ประวัติศาสตร์และวัฒนธรรม","training.0":"ฝึกอ่านพระคัมภีร์ตลอดเล่ม (3 รอบ) · 1 หน่วยกิต","training.1":"ฝึกท่องจำพระคัมภีร์ · 1 หน่วยกิต","training.2":"ฝึกนมัสการในครอบครัว · 1 หน่วยกิต","training.3":"ฝึกความสัมพันธ์ระหว่างบุคคล · 1 หน่วยกิต","training.4":"ฝึกการถวาย · 1 หน่วยกิต","training.title":"การฝึกภาคปฏิบัติ (11 รายการ)","training.note":"การฝึก 11 รายการนี้โรงเรียนเป็นผู้ตรวจรับรอง และหน่วยกิตนับเป็นหน่วยกิตจบการศึกษา","verse.courses":"“จงอุตส่าห์สำแดงตนให้เป็นที่พอพระทัยพระเจ้า เป็นคนงานที่ไม่ต้องอาย ใช้พระวจนะแห่งความจริงอย่างถูกต้อง”","verse.coursesRef":"— 2 ทิโมธี 2:15","verse.adm":"“จงตามเรามา และเราจะตั้งท่านให้เป็นผู้หาคนดั่งหาปลา”","verse.admRef":"— มัทธิว 4:19","verse.life":"“เหล็กลับเหล็กได้ฉันใด คนหนึ่งก็ลับเพื่อนของตนได้ฉันนั้น”","verse.lifeRef":"— สุภาษิต 27:17","verse.digital":"“พระวจนะของพระองค์เป็นโคมสำหรับเท้าของข้าพระองค์ และเป็นความสว่างแก่ทางของข้าพระองค์”","verse.digitalRef":"— สดุดี 119:105","verse.res":"“พระคัมภีร์ทุกตอนได้รับการดลใจจากพระเจ้า และเป็นประโยชน์ในการสอน การตักเตือน การแก้ไขสิ่งผิด และการอบรมในความชอบธรรม”","verse.resRef":"— 2 ทิโมธี 3:16",
  "footer.desc":"หยั่งรากในพระคัมภีร์และการอธิษฐาน เตรียมผู้รับใช้สู่ทุ่งนาแห่งเอเชีย สาขาเชียงใหม่และห้องเรียนออนไลน์ร่วมรับใช้คริสตจักรจีนและพันธกิจข้ามวัฒนธรรม","footer.c1":"วิทยาลัย","footer.c2":"การเรียน","footer.c3":"เริ่มต้น",
  "faq.title":"คำถามที่พบบ่อย","faq.items.0.q":"ไม่มีพื้นฐานศาสนศาสตร์ สมัครได้ไหม?","faq.items.0.a":"ได้ เราให้ความสำคัญกับการเรียนอย่างต่อเนื่อง การรักษาวินัยการเรียน และความตั้งใจรับการเตรียมมากกว่า","faq.items.1.q":"เรียนออนไลน์ทั้งหมดหรือไม่?","faq.items.1.a":"ยึดหลักเรียนยืดหยุ่น มีวิชาออนไลน์ พร้อมสนับสนุนให้ร่วมการฝึกสาวก ภาคปฏิบัติ และการเรียนแบบชุมชนที่เชียงใหม่","faq.items.2.q":"จบแล้วใครขึ้นทะเบียนสถานภาพและมอบปริญญา?","faq.items.2.a":"สถานภาพนักศึกษาขึ้นทะเบียนโดยการพิจารณาของวิทยาลัยหลัก AMAS และดำเนินการจบการศึกษาและปริญญาตามระบบทางการของวิทยาลัย","faq.items.3.q":"เริ่มสมัครอย่างไร?","faq.items.3.a":"กด「สมัครเข้าเรียน」กรอกข้อมูลพื้นฐานและแรงจูงใจ จากนั้นฝ่ายรับสมัครจะติดต่อและแนะนำขั้นตอนต่อไป",
  "giving.cta":"ดูวิธีมีส่วนร่วม","giving.ctaNote":"ทีมงานจะแนะนำรายละเอียดเป็นการส่วนตัว",
  "giving.title":"ถวายสนับสนุน","giving.verse":"“ทุกคนจงให้ตามที่ตนคิดหมายไว้ในใจ มิใช่ด้วยนิสัยเสียดายหรือด้วยความจำใจ เพราะว่าพระเจ้าทรงรักคนที่ให้ด้วยใจยินดี”","giving.verseRef":"— 2 โครินธ์ 9:7","giving.desc":"การศึกษาศาสนศาสตร์เป็นพันธกิจที่ร่วมกันทำ การถวายของคุณช่วยให้ผู้เรียนเรียนจนจบ และหนุนการสอนกับพันธกิจมิชชัน","giving.d1":"ทุนการศึกษา","giving.d1b":"ช่วยผู้เรียนที่ขาดแคลนทุนทรัพย์","giving.d2":"พันธกิจการสอน","giving.d2b":"สนับสนุนคณาจารย์และหลักสูตร","giving.d3":"อบรมมิชชันนารี","giving.d3b":"สนับสนุนผู้เตรียมถูกส่งออก","giving.ok":"ได้รับแล้ว ขอพระเจ้าทรงระลึกถึงของถวายของคุณ!","giving.fail":"เซิร์ฟเวอร์ปฏิเสธ จึงยังไม่ถึงเรา โปรดลองใหม่หรือติดต่อเรา","giving.unsure":"ไม่ได้รับการตอบกลับจากเซิร์ฟเวอร์ จึงยืนยันไม่ได้ว่าส่งถึงหรือไม่ ข้อมูลที่กรอกไว้ยังอยู่ครบ กรุณาติดต่อเราเพื่อตรวจสอบก่อนส่งใหม่ เพื่อไม่ให้ส่งซ้ำ","giving.note":"การถวายเป็นไปโดยสมัครใจ ใช้เพื่อทุนการศึกษา การสอน และมิชชัน สอบถามการใช้ได้ทุกเมื่อ","faq.items.4.q":"จะสนับสนุน AMAS ได้อย่างไร?","faq.items.4.a":"อธิษฐานเผื่อเรา ถวายเพื่อทุนการศึกษา การสอน หรืออบรมมิชชันนารี (ดูส่วนถวายสนับสนุน) หรือแนะนำวิทยาลัยให้คนที่เหมาะสม",
  "promo.tab":"เปิดรับสมัครรุ่น 2026","promo.title":"เปิดรับสมัคร B.Th รุ่นปี 2026","promo.desc":"ออนไลน์ + ออนไซต์เชียงใหม่ · เรียนรายวิชา · รุ่นเดือนตุลาคมเปิดเรียนแล้ว รุ่นเดือนพฤศจิกายนกำลังรับสมัคร อยากทราบเพิ่มเติม? ผู้ช่วยรับสมัครพร้อมตอบทุกเมื่อ","promo.ask":"สอบถามเลย","promo.apply":"สมัครเรียน","admissions.countdown":"รุ่นเดือนตุลาคมเปิดเรียนแล้ว · รุ่นเดือนพฤศจิกายนกำลังรับสมัคร","admissions.started":"รุ่นเดือนตุลาคมเปิดเรียนแล้ว · รุ่นเดือนพฤศจิกายนกำลังรับสมัคร","actions.copy":"คัดลอก","toast.copied":"คัดลอกแล้ว","faq.ask.title":"ยังมีคำถามอื่นอีกไหม?","faq.ask.desc":"ผู้ช่วย AI ตอบได้ตลอดเวลา หรือฝากข้อความถึงฝ่ายรับสมัครโดยตรง เราจะติดต่อกลับโดยเร็ว","faq.ask.ai":"ถามผู้ช่วย AI","faq.ask.leave":"ฝากข้อความถึงฝ่ายรับสมัคร",
  "contact.title":"อยากรู้จักเรามากขึ้น?","contact.desc":"ฝากคำถามไว้ แล้วเราจะติดต่อกลับตามช่องทางที่คุณให้ไว้","contact.locationLabel":"ที่ตั้ง","contact.studyLabel":"การเรียน","contact.studyValue":"ออนไลน์ + ออนไซต์","contact.emailLabel":"อีเมล","contact.phoneLabel":"โทร (ไทย)","contact.phoneCNLabel":"โทร (จีน)","contact.lineLabel":"Line","contact.wechatLabel":"WeChat",
  "form.name":"ชื่อ","form.contact":"อีเมล / Line / WeChat","form.message":"เรื่องที่ต้องการสอบถาม","form.send":"ส่งคำถาม",
  "form.okDemo":"ได้รับแล้ว เวอร์ชันสาธิตจะบันทึกคำถามไว้ในเบราว์เซอร์ของคุณ","form.ok":"ได้รับแล้ว เราจะติดต่อกลับตามช่องทางที่ให้ไว้โดยเร็ว","form.error":"เซิร์ฟเวอร์ปฏิเสธการส่งครั้งนี้ จึงยังไม่ถึงเรา โปรดลองใหม่ หรือติดต่อเราโดยตรง","form.unsure":"ไม่ได้รับการตอบกลับจากเซิร์ฟเวอร์ จึงยืนยันไม่ได้ว่าส่งถึงหรือไม่ ข้อมูลที่กรอกไว้ยังอยู่ครบ กรุณาติดต่อเราเพื่อตรวจสอบก่อนส่งใหม่ เพื่อไม่ให้ส่งซ้ำ",
  "video.title":"วิดีโอแนะนำวิทยาลัย","video.placeholder":"พื้นที่เครื่องเล่นวิดีโอเตรียมไว้แล้ว เชื่อมลิงก์ YouTube / Vimeo / MP4 ได้ภายหลัง",
  "application.title":"สมัครเข้าเรียน","application.hint":"แบบฟอร์มนี้ตรงกับใบสมัครของสำนักงานใหญ่ ช่องที่ระบุว่าไม่บังคับเว้นว่างได้ เจ้าหน้าที่รับสมัครจะติดต่อเพื่อเติมข้อมูลภายหลัง","application.pleaseSelect":"โปรดเลือก",
  "application.fields.nameZh":"ชื่อ (ภาษาจีน)","application.fields.nameEn":"ชื่อ (ภาษาอังกฤษ)","application.fields.gender":"เพศ","application.fields.birth":"เดือน/ปีเกิด","application.fields.nationality":"สัญชาติ","application.fields.language":"ภาษาหลักที่ใช้","application.fields.phone":"โทรศัพท์มือถือ","application.fields.email":"Email / QQ / WeChat","application.fields.city":"ที่อยู่",
  "application.fields.church":"คริสตจักรที่ร่วมปัจจุบัน","application.fields.churchType":"ประเภทคริสตจักร","application.fields.conversion":"เริ่มเชื่อเมื่อ (โดยประมาณ)","application.fields.baptism":"รับบัพติศมาเมื่อ (โดยประมาณ)","application.fields.role":"งานรับใช้ / บทบาทปัจจุบัน","application.fields.referrer":"ผู้แนะนำและเบอร์ติดต่อ",
  "application.fields.program":"หลักสูตรที่สมัคร","application.fields.eduLevel":"วุฒิการศึกษาสูงสุด","application.fields.eduSchool":"สถาบันที่จบ (ไม่บังคับ)","application.edu.secondary":"มัธยมปลายหรือต่ำกว่า","application.edu.college":"อนุปริญญา","application.edu.bachelor":"ปริญญาตรี","application.edu.master":"ปริญญาโทขึ้นไป","application.fields.mode":"รูปแบบเรียนที่ต้องการ","application.fields.gifts":"ของประทาน (ไม่บังคับ)","application.fields.motivation":"แนะนำตัวและคำพยาน","application.ph.motivation":"เริ่มจากสี่ข้อนี้ได้เลย ความยาวไม่สำคัญ ขอเพียงเขียนตามความจริง ไม่ต้องใช้ถ้อยคำสวยงาม:\n1. คุณมาเชื่อพระเจ้าได้อย่างไร มีจุดเปลี่ยนในชีวิตไหม\n2. ปัจจุบันรับใช้อะไรในคริสตจักรหรือในสนามงาน\n3. ทำไมจึงต้องการรับการเตรียมด้านศาสนศาสตร์ในช่วงนี้\n4. หวังจะรับใช้พระเจ้าและผู้คนอย่างไรต่อไป",
  "application.genders.male":"ชาย","application.genders.female":"หญิง",
  "application.languages.mandarin":"จีนกลาง","application.languages.cantonese":"กวางตุ้ง","application.languages.other":"อื่น ๆ",
  "application.churchTypes.tspm":"คริสตจักรสามอิสระ","application.churchTypes.house":"คริสตจักรบ้าน","application.churchTypes.other":"อื่น ๆ",
  "application.programs.bth":"ศาสนศาสตรบัณฑิต B.Th (รุ่นปี 2026)","application.programs.gdip":"G.Dip","application.programs.mdiv":"ศาสนศาสตรมหาบัณฑิต M.DIV","application.programs.dmin":"ดุษฎีบัณฑิตด้านพันธกิจ / พันธกิจศึกษา D.MIN / D.MISS","application.programs.pastor":"อบรมศิษยาภิบาล","application.programs.preaching":"โรงเรียนเทศนา","application.programs.missionary":"อบรมมิชชันนารี",
  "application.modes.online":"ออนไลน์เป็นหลัก","application.modes.onsite":"ออนไซต์เป็นหลัก","application.modes.hybrid":"ออนไลน์ + ออนไซต์",
  "application.consent":"ข้าพเจ้ายืนยันว่าข้อมูลข้างต้นเป็นความจริง และยินดีรับการติดต่อและคำแนะนำการเข้าเรียนจากวิทยาลัย","application.back":"ย้อนกลับ","application.next":"ถัดไป","application.submit":"ส่งใบสมัคร",
  "application.okDemo":"ใบสมัครถูกบันทึกเป็นข้อมูลสาธิตในเครื่องนี้ เวอร์ชันจริงต้องเชื่อมระบบหลังบ้าน","application.ok":"ส่งใบสมัครแล้ว ฝ่ายรับสมัครจะติดต่อกลับโดยเร็ว","application.error":"เซิร์ฟเวอร์ปฏิเสธการส่งครั้งนี้ (ข้อมูลอาจไม่ตรงเงื่อนไข) จึงยังไม่ถึงเรา กรุณาตรวจสอบข้อมูลแล้วลองใหม่ หรือติดต่อตามช่องทางด้านล่าง","application.unsure":"ไม่ได้รับการตอบกลับจากเซิร์ฟเวอร์ จึงยืนยันไม่ได้ว่าใบสมัครส่งถึงหรือไม่ ข้อมูลที่กรอกไว้ยังอยู่ครบและหน้าต่างยังไม่ปิด กรุณาติดต่อฝ่ายรับสมัครตามช่องทางด้านล่างเพื่อตรวจสอบก่อนส่งใหม่ เพื่อไม่ให้ส่งใบสมัครซ้ำ","application.timeout":"หมดเวลารอการตอบกลับจากเซิร์ฟเวอร์ จึงยืนยันไม่ได้ว่าใบสมัครส่งถึงหรือไม่ ข้อมูลที่กรอกไว้ยังอยู่ครบและหน้าต่างยังไม่ปิด กรุณาติดต่อฝ่ายรับสมัครตามช่องทางด้านล่างเพื่อตรวจสอบก่อนส่งใหม่ เพื่อไม่ให้ส่งใบสมัครซ้ำ",
  "application.stepOf":"ขั้นตอนที่ {n} จาก 4",
  "review.fullName":"ชื่อ (จีน)","review.englishName":"ชื่อ (อังกฤษ)","review.gender":"เพศ","review.birth":"เดือน/ปีเกิด","review.nationality":"สัญชาติ","review.language":"ภาษาที่ใช้","review.phone":"มือถือ","review.email":"Email / QQ / WeChat","review.location":"ที่อยู่","review.church":"คริสตจักร","review.churchType":"ประเภทคริสตจักร","review.conversionDate":"เริ่มเชื่อ","review.baptismDate":"บัพติศมา","review.role":"งานรับใช้","review.referrer":"ผู้แนะนำ","review.program":"หลักสูตร","review.eduLevel":"วุฒิสูงสุด","review.eduSchool":"สถาบัน","review.mode":"รูปแบบเรียน","review.gifts":"ของประทาน","review.motivation":"แนะนำตัวและคำพยาน",
  "application.fields.phoneFixed":"โทรศัพท์บ้าน (ไม่บังคับ)","application.fields.churchPhone":"โทรศัพท์คริสตจักร (ไม่บังคับ)","application.fields.family":"สมาชิกในครอบครัว (ไม่บังคับ)","application.fields.familyStatus":"สภาพครอบครัว (ไม่บังคับ)","application.fields.health":"สุขภาพ (ไม่บังคับ)","application.fields.personality":"บุคลิกภาพ (ไม่บังคับ)","application.fields.eduRows":"ประวัติการศึกษา เริ่มจากสูงสุด (ไม่บังคับ)","application.fields.workRows":"ประวัติการทำงาน / พันธกิจ (ไม่บังคับ)","application.fields.vision":"นิมิต (ไม่บังคับ)","application.programs.dip":"อนุปริญญา DIP","application.ph.school":"สถานศึกษา","application.ph.city":"เมือง","application.ph.start":"เข้าศึกษา (ปี-เดือน)","application.ph.end":"จบ (ปี-เดือน)","application.ph.degree":"วุฒิ","application.ph.org":"คริสตจักร / องค์กร","application.ph.from":"เริ่ม (ปี-เดือน)","application.ph.to":"สิ้นสุด (ปี-เดือน)","application.ph.title":"ตำแหน่ง","application.ph.rel":"ความสัมพันธ์","application.ph.name":"ชื่อ","application.ph.birth":"เกิด (ปี-เดือน)","application.ph.faith":"ความเชื่อ","review.phone_fixed":"โทรศัพท์บ้าน","review.phone_church":"โทรศัพท์คริสตจักร","review.family":"ครอบครัว","review.family_status":"สภาพครอบครัว","review.health":"สุขภาพ","review.personality":"บุคลิกภาพ","review.edu":"การศึกษา","review.work":"การทำงาน / พันธกิจ","review.vision":"นิมิต",
  "board.aria":"ห้องเรียนออนไลน์และประกาศ","board.live":"ห้องเรียนออนไลน์","board.guest":"ยินดีต้อนรับผู้เข้าฟัง","board.join":"เข้าห้องเรียนออนไลน์","board.id":"รหัสประชุม","board.pw":"รหัสผ่าน","board.video":"แนะนำหลักสูตร · ปฐมนิเทศ","board.yt":"ดูบน YouTube","board.cn":"ดู (จีน)","board.ann":"ประกาศ"
 }
};

let currentLang = "zh";
try{ currentLang = localStorage.getItem("amas-lang") || "zh"; }catch(e){}
try{ const urlLang = new URLSearchParams(location.search).get("lang"); if(urlLang && i18n[urlLang]) currentLang = urlLang; }catch(e){}
if(!i18n[currentLang]) currentLang = "zh";

// 取词条；缺失时回退中文，再回退键名本身，方便发现漏翻
function t(key, vars){
  let s = i18n[currentLang]?.[key] ?? i18n.zh[key] ?? key;
  if(vars) for(const k in vars) s = s.replaceAll("{"+k+"}", vars[k]);
  return s;
}

function applyLanguage(lang, preserveInFlight){
  currentLang = i18n[lang] ? lang : "zh";
  try{ localStorage.setItem("amas-lang", currentLang); }catch(e){}
  document.documentElement.lang = ({ zh:"zh-CN", en:"en", ko:"ko", th:"th" })[currentLang] || "zh-CN";

  $$("[data-i18n]").forEach(el => {
    const val = i18n[currentLang][el.dataset.i18n];
    if(val === undefined) return;
    const text = el.dataset.i18nN !== undefined ? val.replaceAll("{n}", el.dataset.i18nN) : val;
    // 只有确实含标记（如 <br>）的词条才走 innerHTML
    if(text.includes("<")) el.innerHTML = text; else el.textContent = text;
  });
  $$("[data-i18n-aria]").forEach(el => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
  $$("[data-i18n-ph]").forEach(el => el.placeholder = t(el.dataset.i18nPh));

  $("#langBtn").setAttribute("aria-label", t("a11y.langSwitch"));
  applyTheme(currentTheme, { persist:false });          // 刷新主题按钮的 aria/title 文案
  // 公告条按钮的文案随暂停状态变化，无法用 data-i18n-aria 静态绑定，这里手动刷新
  if(typeof syncAnnounceToggle === "function") syncAnnounceToggle();
  const ids = document.getElementById("liveIds");
  if(ids && ids.dataset.tpl) ids.textContent = ids.dataset.tpl.replace("{id}", t("board.id")).replace("{pw}", t("board.pw"));
  refreshStepsLabel();
  renderContactMeta();
  if(appModal?.classList.contains("open") && appStep === 3) buildReview();
  if(typeof refreshLangMenu === "function") refreshLangMenu();
  const fd = $("#formDl");
  if(fd && CONFIG.applicationForm){
    fd.href = CONFIG.applicationForm[currentLang] || CONFIG.applicationForm.zh;
    const tag = fd.closest(".resource-row")?.querySelector("span"); if(tag) tag.textContent = /\.pdf$/.test(fd.getAttribute("href")) ? "PDF" : "DOCX";
  }
  if(typeof refreshCountdown === "function") refreshCountdown();
  applyCourseVisibility();
  announceResourceCount();
  // 上传规则提示：上限从常量算出来填进去，不在文案里写死数字 ——
  // 改 UPLOAD_MAX_BYTES 时四种语言会一起跟着变，不会对不上。
  const uh = $("#uploadHint");
  if(uh && typeof UPLOAD_MAX_BYTES === "number") uh.textContent = t("upload.hint", { max: fmtSize(UPLOAD_MAX_BYTES) });
  /* 切语言时把资源行的旧状态全部撤掉，并让在途的 HEAD 结果作废。
     否则：中文下点出的中文状态会留在英文页面上；更糟的是在途结果回来后
     会盖到新语言的行上，指向的还是上一个语言的文件。 */
  // 切语言同样要作废在途的聊天请求：用上一个语言问出去的回答，
  // 回来时插进已经换成新语言的会话里，只会让人莫名其妙。
  if(!preserveInFlight && typeof chatEpoch === "number"){ chatEpoch++; if(typeof setChatBusy === "function") setChatBusy(false); }
  if(!preserveInFlight && typeof resourceEpoch === "number"){
    resourceEpoch++;
    $$(".resource-row").forEach(r => {
      clearResourceStatus(r);
      const tg = r.querySelector("[data-download],.resource-dl");
      if(tg && typeof resourceBusy === "function") resourceBusy(tg, false);
    });
  }
}
/* 四语言下拉切换 */
const LANG_LABELS = { zh:"中文", en:"English", ko:"한국어", th:"ไทย" };
function refreshLangMenu(){
  const cur = $("#langCurrent");
  if(cur) cur.textContent = LANG_LABELS[currentLang] || "中文";
  $$("#langList button").forEach(b => b.classList.toggle("active", b.dataset.lang === currentLang));
}
function closeLangList(){
  const l = $("#langList");
  if(l && !l.hidden){ l.hidden = true; $("#langBtn").setAttribute("aria-expanded","false"); }
}
$("#langBtn").addEventListener("click", () => {
  const l = $("#langList");
  l.hidden = !l.hidden;
  $("#langBtn").setAttribute("aria-expanded", String(!l.hidden));
});
$$("#langList button").forEach(b => b.addEventListener("click", () => {
  applyLanguage(b.dataset.lang);
  closeLangList();
}));
document.addEventListener("click", e => { if(!e.target.closest(".lang-menu")) closeLangList(); });
refreshLangMenu();


/* ===== 遮罩层通用逻辑：焦点陷阱 + 焦点归还 ===== */
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
const openLayers = [];   // 栈顶即当前生效的遮罩

function openLayer(root, panel, onClose){
  const layer = { root, panel, onClose, restoreTo: document.activeElement };
  openLayers.push(layer);
  root.classList.add("open");
  root.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  // 焦点移入面板：优先第一个可聚焦元素，否则给面板本身临时 tabindex
  const first = $$(FOCUSABLE, panel).find(el => el.offsetParent !== null);
  if(first) first.focus();
  else { panel.setAttribute("tabindex","-1"); panel.focus(); }
  return layer;
}
function closeLayer(root, { restore = true } = {}){
  const idx = openLayers.findIndex(l => l.root === root);
  if(idx === -1) return;
  const [layer] = openLayers.splice(idx, 1);
  root.classList.remove("open");
  root.setAttribute("aria-hidden", "true");
  if(!openLayers.length) document.body.classList.remove("modal-open");
  layer.onClose?.();
  if(restore) layer.restoreTo?.focus?.();
}
document.addEventListener("keydown", e => {
  const layer = openLayers[openLayers.length - 1];
  if(!layer) return;
  if(e.key === "Escape"){ e.preventDefault(); closeLayer(layer.root); return; }
  if(e.key !== "Tab") return;
  const items = $$(FOCUSABLE, layer.panel).filter(el => el.offsetParent !== null);
  if(!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
  else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
});


/* ===== 校标灯箱 ===== */
const sealModal = $("#sealModal");
$$("[data-open-seal]").forEach(x => x.addEventListener("click", () =>
  openLayer(sealModal, $(".seal-card", sealModal))
));
$$("[data-close-seal]").forEach(x => x.addEventListener("click", () => closeLayer(sealModal)));

/* ===== 移动端抽屉 ===== */
/* ===== 顶部公告条：暂停 / 继续 =====
   WCAG 2.2.2：自动开始、持续超过 5 秒且与其它内容并列呈现的移动内容，
   必须提供暂停、停止或隐藏的机制。原先只有 :hover 会暂停，触屏与键盘都用不上。
   状态写在 .announce-bar 上而非按钮上，让 CSS 能同时驱动动画与图标。 */
// 元素在函数里即时查询，不用模块级 const —— applyLanguage() 会调用本函数，
// 而它可能先于这一段执行，届时 const 还在暂时性死区里，会直接抛 ReferenceError。
function syncAnnounceToggle(){
  const announceBar = $(".announce-bar"), announceToggle = $("#announceToggle");
  if(!announceBar || !announceToggle) return;
  const paused = announceBar.classList.contains("announce-paused");
  announceToggle.setAttribute("aria-pressed", paused ? "true" : "false");
  const label = t(paused ? "a11y.announceResume" : "a11y.announcePause");
  announceToggle.setAttribute("aria-label", label);
  announceToggle.title = label;
}
const announceToggle = $("#announceToggle");
if(announceToggle){
  announceToggle.addEventListener("click", () => {
    $(".announce-bar").classList.toggle("announce-paused");
    syncAnnounceToggle();
  });
  syncAnnounceToggle();
}

const drawer = $("#mobileDrawer"), menuBtn = $("#menuBtn");
function openDrawer(){
  openLayer(drawer, $(".drawer-panel", drawer), () => menuBtn.setAttribute("aria-expanded","false"));
  menuBtn.setAttribute("aria-expanded","true");
}
function closeDrawer(opts){ closeLayer(drawer, opts); }
menuBtn.addEventListener("click", openDrawer);
$$("[data-close-drawer]").forEach(x => x.addEventListener("click", () =>
  // 点导航链接关闭时不要把焦点抢回汉堡按钮，让锚点跳转自然生效
  closeDrawer({ restore: x.tagName !== "A" })
));


/* ===== 导航高亮 =====
   学费 / 见证在桌面导航里没有独立入口，归到最接近的父级条目下高亮 */
const NAV_ALIAS = { tuition:"admissions", mission:"about", programs:"courses" };
const sections = $$("main section[id]");
const navLinks = $$(".desktop-nav a");
const navObs = new IntersectionObserver(entries => {
  const visible = entries.filter(e => e.isIntersecting)
                         .sort((a,b) => b.intersectionRatio - a.intersectionRatio)[0];
  if(!visible) return;
  const id = NAV_ALIAS[visible.target.id] || visible.target.id;
  navLinks.forEach(a => a.classList.toggle("active", a.getAttribute("href") === "#" + id));
}, { rootMargin:"-35% 0px -55% 0px", threshold:[0,.2,.5] });
sections.forEach(s => navObs.observe(s));

/* ===== 滚动显现 =====
   html.js-reveal 由 <head> 里的脚本按能力/动效偏好决定是否加；
   没加就说明元素本来就是可见的，这里不必再观察 */
if(document.documentElement.classList.contains("js-reveal")){
  const revObs = new IntersectionObserver(entries => entries.forEach(e => {
    if(e.isIntersecting){ e.target.classList.add("visible"); revObs.unobserve(e.target); }
  }), { threshold:.12 });
  $$(".reveal").forEach(el => revObs.observe(el));
}

/* ===== 滚动按钮 ===== */
$$("[data-scroll]").forEach(b => b.addEventListener("click", () =>
  $(b.dataset.scroll)?.scrollIntoView({ behavior:"smooth" })
));
$("#backToTop").addEventListener("click", () => window.scrollTo({ top:0, behavior:"smooth" }));

/* ===== 课程筛选 + 折叠展开 ===== */
const COURSE_LIMIT = 6;
let coursesExpanded = false;
function announceCourseCount(){
  const n = $$(".course-card:not(.hidden-card)").length;
  $("#courseCount").textContent = t("courses.count", { n });
}

/* 课程可见性：按学位层级筛选 + 折叠限额。
   分类筛选与搜索框的 UI 已按 Enos 要求移除。卡片上仍保留 data-category，
   因为课程卡右下角那个分类胶囊还要靠它显示分类名 —— 但这里不再按它过滤。 */
function applyCourseVisibility(){
  const lv = $(".level-row .filter.active")?.dataset.levelFilter || "all";
  let shown = 0, total = 0;
  $$(".course-card").forEach(card => {
    const match = (lv === "all" || card.dataset.level === lv);
    if(match) total++;
    const visible = match && (coursesExpanded || shown < COURSE_LIMIT);
    if(visible) shown++;
    card.classList.toggle("hidden-card", !visible);
  });
  const btn = $("#courseMoreBtn");
  if(btn){
    btn.hidden = total <= COURSE_LIMIT;
    $("span", btn).textContent = coursesExpanded
      ? t("courses.less")
      : t("courses.more", { n: total - COURSE_LIMIT });
  }
  renderLevelNote(lv);
  announceCourseCount();
}

/** 说明跟着选中的层级走。
    一整段把四种情形全写在一起，缩到窄屏就是三行灰字，谁也不看。
    选哪个层级就只说哪一条；同时改写 data-i18n，切语言后仍取到对应那一条。 */
function renderLevelNote(lv){
  const el = $(".level-note");
  if(!el) return;
  const key = "courses.note." + (["bth","mdiv","dmin","none"].includes(lv) ? lv : "all");
  el.dataset.i18n = key;
  el.textContent = t(key);
}

$$(".filter").forEach(btn => btn.addEventListener("click", () => {
  /* 只清**本行**的选中态（现在只剩层级一行，保留按行清理以免日后再加一组时踩坑）。 */
  const row = btn.closest(".filter-row") || document;
  $$(".filter", row).forEach(x => { x.classList.remove("active"); x.setAttribute("aria-pressed","false"); });
  btn.classList.add("active"); btn.setAttribute("aria-pressed","true");
  coursesExpanded = false;
  applyCourseVisibility();
}));
$("#courseMoreBtn")?.addEventListener("click", () => {
  coursesExpanded = !coursesExpanded;
  applyCourseVisibility();
  if(!coursesExpanded) $("#courses")?.scrollIntoView({ behavior: "smooth" });
});
applyCourseVisibility();

/* ===== 资源搜索 ===== */
function announceResourceCount(){
  const n = $$(".resource-row:not(.resource-hidden)").length;
  $("#resourceCount").textContent = t("resources.count", { n });
}
$("#resourceSearch").addEventListener("input", e => {
  const q = e.target.value.trim().toLowerCase();
  $$(".resource-row").forEach(r => r.classList.toggle("resource-hidden",
    !!q && !r.dataset.search.toLowerCase().includes(q) && !r.textContent.toLowerCase().includes(q)
  ));
  announceResourceCount();
});

/* ===== Toast ===== */
let toastTimer;
function toast(msg){
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
}

/* ===== 资源中心：真实文件交付 =====
   这里此前有两个坑，都会让访客白点一次：

   一、**静默失败**。原实现是 a.href=真实路径 + a.click()。文件若 404（还没上传、
       路径写错、被 CDN 拦掉），浏览器什么都不做 —— 没有文件、没有提示、页面纹丝不动。
       实测确认：点「下载 ↓」后落盘 0 个文件、页面 0 条提示。访客只会以为网站坏了。

   二、**拿文本冒充 PDF**。原实现在 CONFIG.resources 没配时，会即时生成一个 .txt
       占位文档递给用户，而那一行的标签明晃晃写着「PDF」。实测：落盘
       student-handbook.txt，行标签仍是 PDF。这条兜底整个删掉 ——
       没有正式文件就如实说没有，不能发个假的糊弄过去。

   现在的做法：先 HEAD 探一下文件在不在，再决定是下载还是显示明确的不可用状态，
   并把访客引到已有的出口（联系招生同工 / 在线申请）。不编造任何课程、收费或认证内容。 */

/** 在资源行下方显示一条状态，并把焦点带过去（键盘访客也要知道发生了什么）。
    kind: "missing" 文件取不到 | "notready" 尚无正式文件 */
/* 四种状态，出口与焦点行为各不相同：
     checking —— 只是「还在查」，不是结论。不给联系/申请出口（还没到那一步），
                 也**不抢焦点** —— 等待中把焦点从按钮上拽走，键盘访客会莫名其妙。
     timeout  —— 没查出结果，该给「重试」；文件多半是在的，不该劝人去联系同工。
     missing  —— 查过了，取不到。给联系与申请出口。
     notready —— 压根没配正式文件。同上。 */
function showResourceStatus(row, kind, name){
  if(!row) return null;
  let box = row.querySelector(".resource-status");
  if(!box){
    box = document.createElement("p");
    box.className = "resource-status";
    box.setAttribute("role", "status");
    box.setAttribute("tabindex", "-1");
    row.appendChild(box);
  }
  const msg = kind === "notready" ? t("resources.notReady", { name })
    : kind === "checking" ? t("resources.checking", { name })
    : kind === "timeout"  ? t("resources.timeout", { name })
    : t("resources.unavailable", { name });

  box.innerHTML = "";
  box.dataset.kind = kind;
  box.classList.toggle("is-checking", kind === "checking");
  const strong = document.createElement("b");
  strong.textContent = msg;
  box.appendChild(strong);

  if(kind === "checking"){
    // 只说「在查」，不给出口、不抢焦点。role=status 会让读屏自己播报。
    row.classList.add("has-status");
    return box;
  }

  const hint = document.createElement("span");
  hint.textContent = kind === "timeout" ? t("resources.timeoutHint") : t("resources.unavailableHint");
  box.appendChild(hint);

  const acts = document.createElement("span");
  acts.className = "resource-status-acts";
  if(kind === "timeout"){
    // 超时的正确出口是重试，不是改去联系同工 —— 文件很可能就在那儿
    const rb = document.createElement("button");
    rb.type = "button";
    rb.textContent = t("resources.retry");
    rb.addEventListener("click", () => {
      const trigger = row.querySelector("[data-download],.resource-dl");
      if(trigger) trigger.click();
    });
    acts.appendChild(rb);
  }
  // 出口用已有的锚点与既有的申请入口，不新造流程
  const a1 = document.createElement("a");
  a1.href = "#contact";
  a1.textContent = t("resources.contactLink");
  const b1 = document.createElement("button");
  b1.type = "button";
  b1.setAttribute("data-open-application", "");
  b1.textContent = t("resources.applyLink");
  b1.addEventListener("click", () => openApplication());
  acts.appendChild(a1); acts.appendChild(b1);
  box.appendChild(acts);
  row.classList.add("has-status");
  try{ box.focus({ preventScroll: true }); }catch(e){ box.focus(); }
  revealStatus(box);
  return box;
}
function clearResourceStatus(row){
  const box = row && row.querySelector(".resource-status");
  if(box) box.remove();
  if(row) row.classList.remove("has-status");
}

/* 一次 HEAD 最多等多久。没有上限的话，服务器挂住时按钮会永远停在 aria-busy，
   访客看到的就是一个变灰、点不动、也不说话的按钮。 */
const RESOURCE_HEAD_TIMEOUT = 8000;

/** 文件在不在。同源静态站，HEAD 足够。
    返回 "ok" / "missing"（非 2xx 或网络错误）/ "timeout"（超时）——
    三者要分开，因为**超时该让人重试，而不存在则不该**。 */
async function resourceReachable(url){
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; if(ctl) ctl.abort(); }, RESOURCE_HEAD_TIMEOUT);
  try{
    const r = await fetch(url, { method:"HEAD", cache:"no-store", signal: ctl ? ctl.signal : undefined });
    clearTimeout(timer);
    return r.ok ? "ok" : "missing";
  }catch(e){
    clearTimeout(timer);
    return timedOut ? "timeout" : "missing";
  }
}

/** 真正把文件递给用户。取不到就显示不可用状态，绝不静默。 */
/* 世代令牌。每次点击、以及每次切换语言都会 +1。
   在途的 HEAD 回来时先比对令牌，对不上就直接丢弃 —— 否则会出现：
   访客点了中文手册、等待期间切成英文，旧的中文结果照样盖到英文行上。 */
let resourceEpoch = 0;

/** 在途标记挂在元素自己身上。
    不能只靠 CSS 的 pointer-events:none：那挡得住鼠标，**挡不住键盘回车**，
    键盘访客连按两下照样发两次 HEAD。 */
function resourceBusy(trigger, on){
  if(!trigger) return;
  trigger.classList.toggle("is-busy", on);
  if(on){
    trigger.setAttribute("aria-busy", "true");
    trigger.dataset.busy = "1";
    if(trigger.tagName === "BUTTON") trigger.disabled = true;
    else trigger.setAttribute("aria-disabled", "true");
  }else{
    trigger.removeAttribute("aria-busy");
    delete trigger.dataset.busy;
    if(trigger.tagName === "BUTTON") trigger.disabled = false;
    else trigger.removeAttribute("aria-disabled");
  }
}

async function deliverResource(url, row, name, trigger){
  // 重复点击：在途期间直接返回，不再发第二次 HEAD、不再开第二次下载
  if(trigger && trigger.dataset.busy === "1") return false;

  const epoch = ++resourceEpoch;
  clearResourceStatus(row);
  resourceBusy(trigger, true);

  /* 等待提示延迟 400ms 再出。文件一般是本地静态资源，HEAD 几十毫秒就回来了，
     立刻显示又立刻消失只会闪一下，比不显示更糟。只有真的慢才需要说话。 */
  let waitBox = null;
  const waitTimer = setTimeout(() => {
    if(epoch !== resourceEpoch) return;
    waitBox = showResourceStatus(row, "checking", name);
  }, 400);

  const state = await resourceReachable(url);
  clearTimeout(waitTimer);

  // 令牌对不上：这次结果已经过期（用户又点了别的，或切了语言），什么都不做
  if(epoch !== resourceEpoch) return false;

  resourceBusy(trigger, false);
  if(waitBox) clearResourceStatus(row);

  if(state === "timeout"){ showResourceStatus(row, "timeout", name); return false; }
  if(state !== "ok"){ showResourceStatus(row, "missing", name); return false; }

  const a = document.createElement("a");
  a.href = url;
  a.download = "";
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  return true;
}

function resourceName(row){
  const h = row && row.querySelector("h3");
  return h ? h.textContent.trim() : "";
}

$$("[data-download]").forEach(btn => btn.addEventListener("click", async () => {
  const key = btn.dataset.download;
  const row = btn.closest(".resource-row");
  const name = resourceName(row);
  let real = CONFIG.resources?.[key];
  if(real && typeof real === "object") real = real[currentLang] || real.zh;
  // 没配正式文件就如实说没有 —— 不再生成 .txt 占位文档冒充 PDF
  if(!real){ showResourceStatus(row, "notready", name); return; }
  await deliverResource(real, row, name, btn);
}));

/* Word 版申请表是一个静态 <a download>。静态锚点同样会在 404 时一声不吭，
   所以这里接管它的点击，走与上面同一条交付路径。 */
(function(){
  const fd = $("#formDl");
  if(!fd) return;
  fd.addEventListener("click", async (e) => {
    e.preventDefault();
    const row = fd.closest(".resource-row");
    const name = resourceName(row);
    const url = fd.getAttribute("href");
    if(!url){ showResourceStatus(row, "notready", name); return; }
    await deliverResource(url, row, name, fd);
  });
})();

/* ===== 介绍视频弹窗 ===== */
const videoModal = $("#videoModal");
function mountVideo(){
  if(!CONFIG.videoUrl) return;                       // 没配地址就保留占位说明
  const holder = $(".video-placeholder", videoModal);
  if(holder.dataset.mounted) return;
  const isFile = /\.(mp4|webm|ogg)(\?|$)/i.test(CONFIG.videoUrl);
  holder.innerHTML = isFile
    ? `<video src="${escapeHTML(CONFIG.videoUrl)}" controls playsinline style="width:100%;height:auto;display:block"></video>`
    : `<iframe src="${escapeHTML(CONFIG.videoUrl)}" title="${escapeHTML(t("video.title"))}" allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture" allowfullscreen style="width:100%;aspect-ratio:16/9;border:0;display:block"></iframe>`;
  holder.style.minHeight = "0";
  holder.style.padding = "0";
  holder.dataset.mounted = "1";
}
$("#videoBtn")?.addEventListener("click", () => {
  mountVideo();
  openLayer(videoModal, $(".video-card", videoModal), () => {
    const v = $("video", videoModal); v?.pause();
    const f = $("iframe", videoModal); if(f) f.src = f.src;   // 停止 iframe 播放
  });
});
$$("[data-close-video]").forEach(x => x.addEventListener("click", () => closeLayer(videoModal)));


/* ===== 提交到后端（未配置 endpoint 时回退到本地演示）===== */
/* 数据库通道：SUPA 配置后，每次提交**先**写入 Supabase，再发邮件（Enos 2026-10-26）。
   原来是邮件成功后才写库：邮件服务连不上（大陆网络常见）时，邮箱和后台两边都没有这份报名。
   先写库后，邮件失败访客重交会再写一次，所以按内容算一个指纹 dedupeKey，
   数据库对同一指纹只收一次（0039 唯一索引，重复的那次 409 静默忽略）。静默失败，绝不影响邮件通道。 */
async function dedupeKey(kind, data){
  try{
    const o = {};
    Object.keys(data).sort().forEach(k => { if(k !== "submittedAt") o[k] = data[k]; });
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(kind + "|" + JSON.stringify(o)));
    return [...new Uint8Array(buf)].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
  }catch(e){ return ""; }
}
async function logToDB(kind, payload){
  const S = window.SUPA || {};
  /* 只判非空挡不住占位串：英文模板值会把表单内容 POST 到占位地址。用 supabase-config.js 的统一判据。 */
  if(!(window.SUPA_IS_FILLED && window.SUPA_IS_FILLED())) return;
  const data = {};
  for(const k in payload){ if(!k.startsWith("_")) data[k] = payload[k]; }
  const key = await dedupeKey(kind, data);
  if(key) data.dedupeKey = key;
  const rec = {
    type: kind,
    name: String(payload.fullName || payload.name || payload["姓名"] || ""),
    contact: String(payload.email || payload.contact || payload.phone || payload["联系方式"] || ""),
    program: String(payload.program || ""),
    lang: String(payload.lang || currentLang || ""),
    data
  };
  try{
    fetch(S.url + "/rest/v1/submissions", {
      method: "POST",
      headers: { apikey: S.anonKey, Authorization: "Bearer " + S.anonKey, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify(rec)
    }).catch(() => {});
  }catch(e){}
}

async function sendPayload(kind, payload){
  if(!CONFIG.formEndpoint){
    const key = kind === "application" ? "amas-applications"
              : kind === "chat"        ? "amas-chat-messages"
              : "amas-inquiries";
    try{
      const all = JSON.parse(localStorage.getItem(key) || "[]");
      all.push(payload);
      localStorage.setItem(key, JSON.stringify(all));
    }catch(e){}
    logToDB(kind, payload);
    return { ok:true, demo:true };
  }
  logToDB(kind, payload);                    // 先存后台，邮件成不成都不丢（不等它，静默失败）
  /* 提交必须有超时上限。没有的话，服务器一挂住，按钮就永远停在「提交中…」，
     访客辛苦填完的一整份资料既送不出去也拿不回来 —— 这正是 AMAS 学员所在的
     泰国 / 中国大陆常见的网络状况。 */
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; if(ctl) ctl.abort(); }, SUBMIT_TIMEOUT);
  let res;
  try{
    res = await fetch(CONFIG.formEndpoint, {
      method: "POST",
      headers: CONFIG.formHeaders,
      body: JSON.stringify(payload),
      signal: ctl ? ctl.signal : undefined
    });
  }catch(e){
    clearTimeout(timer);
    /* 超时与普通网络错要分开抛，但**两者都属于「无法确认是否已送达」**：
       走到这里说明根本没拿到回应，请求可能已经送到了。
       至于拿到了回应的情况，见下面按状态码分流：**只有 4xx 业务拒绝
       （kind="rejected"）才是能证明的失败**；5xx 与 408 归 kind="server"，
       服务端可能写入后才失败，同样只能说无法确认。
       分开抛只为让文案能说清成因，不是为了给网络错配「直接重投」的建议。 */
    const err = new Error(timedOut ? "submit_timeout" : "submit_network");
    err.kind = timedOut ? "timeout" : "network";
    throw err;
  }
  clearTimeout(timer);
  if(!res.ok){
    /* 非 2xx 不能一律当成「没送达」。
       4xx 是服务端**明确拒绝**了这次请求（参数不合法、被限流、被禁止…），
       请求没有被接受，说「没有送达」是站得住的。
       5xx 是服务端**自己出错**了 —— 它完全可能已经把内容写进去/排进队列之后才失败。
       断言「没有送达」会诱导访客重投，造成重复递交。所以 5xx 归入「无法确认」。
       408（Request Timeout）虽是 4xx，但含义是服务端没收完请求就放弃了，
       归属模糊，按保守原则也归入「无法确认」—— 宁可让人先核实，不可让人白交两份。 */
    const e2 = new Error("HTTP " + res.status);
    e2.status = res.status;
    e2.kind = (res.status >= 400 && res.status < 500 && res.status !== 408) ? "rejected" : "server";
    throw e2;
  }
  return { ok:true, demo:false };
}

/* 一次提交最多等多久。比资源 HEAD 宽松：POST 带着整份表单，本来就更慢。
   但不能没有上限 —— 无上限等于把访客永远锁在「提交中…」。 */
const SUBMIT_TIMEOUT = 15000;

// 提交按钮的忙碌态
function setBusy(btn, busy, labelEl){
  btn.setAttribute("aria-busy", busy ? "true" : "false");
  btn.disabled = busy;
  if(labelEl){
    if(busy){ labelEl.dataset.prev = labelEl.textContent; labelEl.textContent = t("actions.sending"); }
    else if(labelEl.dataset.prev){ labelEl.textContent = labelEl.dataset.prev; delete labelEl.dataset.prev; }
  }
}


/* ===== 申请弹窗（四步向导，栏位与总校《神学校入学申请表》一致，Enos 2026-10-26）===== */
const APP_STEPS = 4;
const appModal = $("#applicationModal"), appForm = $("#applicationForm");
let appStep = 1;

// 每打开一次弹窗就换一个「世代号」。提交是异步的，而用户完全可能在响应回来之前
// 关掉弹窗、再重新打开、重新填 —— 这时那次在途响应已经不属于眼前这个弹窗了。
// 实测过没有这道闸的后果：提交在途 -> Esc -> 立刻重开并输入 -> 1.5 秒后响应回来，
// 把用户刚重开并重填的弹窗直接关掉并 reset()，输入的内容当场消失。
let appOpenEpoch = 0;
function openApplication(){
  appOpenEpoch++;
  // 停在上次那一步，而不是每次都回到第 1 步。
  // 关闭弹窗并不清空表单（只有提交成功后才 reset），所以原先的行为是自相矛盾的：
  // 数据还在，位置却丢了 —— 填到第 3 步的访客关掉再打开，要对着已经填好的字段
  // 再点三次「下一步」才回到原处。位置和数据要么一起留，要么一起清。
  showAppStep(appStep);
  openLayer(appModal, $(".application-card", appModal));
}
function closeApplication(){ closeLayer(appModal); }
$$("[data-open-application]").forEach(x => x.addEventListener("click", openApplication));
$$("[data-close-application]").forEach(x => x.addEventListener("click", closeApplication));

function stepValid(step){
  const sec = $(`.app-step[data-step="${step}"]`);
  let ok = true;
  $$("input,textarea,select", sec).forEach(f => {
    if(f.closest(".honeypot")) return;
    if(!f.checkValidity()){ if(ok) f.reportValidity(); ok = false; }
  });
  return ok;
}
function refreshStepsLabel(){
  $(".steps")?.setAttribute("aria-label", t("application.stepOf", { n: appStep }));
}
// moveFocus：只有「用户自己按了上一步/下一步」时才移动焦点。
// 打开弹窗那次不移 —— openLayer 已经负责把焦点放进面板，两边抢会打架。
function showAppStep(step, { moveFocus = false } = {}){
  appStep = step;
  refreshStepsLabel();
  $$(".app-step").forEach(s => s.classList.toggle("active", Number(s.dataset.step) === step));
  $$("[data-step-indicator]").forEach(s => {
    const on = Number(s.dataset.stepIndicator) <= step;
    s.classList.toggle("active", on);
    s.setAttribute("aria-current", Number(s.dataset.stepIndicator) === step ? "step" : "false");
  });
  $("#prevStep").disabled = step === 1;
  $("#nextStep").classList.toggle("hidden", step === APP_STEPS);
  $("#submitApplication").classList.toggle("hidden", step !== APP_STEPS);
  $("#applicationStatus").textContent = "";
  $("#applicationStatus").removeAttribute("data-state");
  if(step === APP_STEPS) buildReview();
  // 换步后焦点必须进入新步骤。不进的话键盘访客点完「下一步」，焦点还留在按钮上，
  // 而新步骤的字段在 DOM 里排在按钮**前面** —— 实测要按两次 Tab（绕过焦点环回到关闭键）
  // 或两次 Shift+Tab 才能摸到本步第一个输入框。读屏访客则完全收不到「换步了」的信号。
  // 第 4 步focus到复核框而不是同意勾选框：复核内容在勾选框之前，直接跳到勾选框
  // 等于让读屏访客跳过了要他确认的全部内容。
  if(moveFocus){
    const sec = $(`.app-step[data-step="${step}"]`);
    const target = step === APP_STEPS ? $("#applicationReview", sec)
                                      : $$(FOCUSABLE, sec).find(el => el.offsetParent !== null);
    (target || sec)?.focus?.();
  }
}
// 复核页：值为枚举的字段翻译成当前语言的文字
const REVIEW_ENUMS = { gender:"genders", language:"languages", churchType:"churchTypes", program:"programs", mode:"modes", eduLevel:"edu" };
function buildReview(){
  const fd = new FormData(appForm);
  /* 与总校申请表对齐后新增的多行栏位（学历 / 工作 / 家庭）在复核页合成一行一条 */
  const rowsOf = (pre, n, cols) => Array.from({ length: n }, (_, i) =>
    cols.map(c => String(fd.get(pre + i + "_" + c) || "").trim()).filter(Boolean).join(" · ")).filter(Boolean).join("\n");
  const COMBO = { edu: () => rowsOf("edu", 2, ["school","city","start","end","degree"]),
                  work: () => rowsOf("work", 2, ["org","city","start","end","title"]),
                  family: () => rowsOf("fam", 3, ["rel","name","birth","faith"]) };
  const keys = ["fullName","englishName","gender","birth","nationality","language","phone","phone_fixed","email","location",
                "church","churchType","phone_church","conversionDate","baptismDate","role","referrer",
                "family","family_status","health","personality",
                "program","eduLevel","edu","work","mode","gifts","vision","motivation"];
  $("#applicationReview").innerHTML = "<dl>" + keys.map(k => {
    let v = (COMBO[k] ? COMBO[k]() : fd.get(k)) || "—";
    if(v !== "—" && REVIEW_ENUMS[k]) v = t("application." + REVIEW_ENUMS[k] + "." + v);
    return `<dt>${escapeHTML(t("review." + k))}</dt><dd style="white-space:pre-line">${escapeHTML(v)}</dd>`;
  }).join("") + "</dl>";
}
$("#nextStep").addEventListener("click", () => { if(stepValid(appStep)) showAppStep(Math.min(APP_STEPS, appStep + 1), { moveFocus:true }); });
$("#prevStep").addEventListener("click", () => showAppStep(Math.max(1, appStep - 1), { moveFocus:true }));

appForm.addEventListener("submit", async e => {
  e.preventDefault();
  /* 在途期间吞掉重复提交。setBusy 只把按钮设成 disabled —— 挡得住点击与回车，
     挡不住不经过按钮的提交（form.requestSubmit()）：本地实测在途时再提交一次会发出第二份申请，
     学校会收到两份一样的申请材料。与联系表单、giving.html 同一写法。
     回归：scripts/test-form-keyboard-resubmit.mjs */
  const busyBtn = $("#submitApplication");
  if(busyBtn && busyBtn.disabled) return;
  for(let s = 1; s < APP_STEPS; s++){
    if(!stepValid(s)){ showAppStep(s); return; }
  }
  if(!stepValid(APP_STEPS)) return;

  const data = Object.fromEntries(new FormData(appForm).entries());
  if(data.website){ closeApplication(); return; }          // 蜜罐被填 = 机器人，静默丢弃
  delete data.website;
  data._form = "admission-application";
  data._autoresponse = "感谢你联系 AMAS 亚洲宣教神学院！我们已收到你的资料，招生同工会尽快与你联系。Thank you for contacting AMAS — we have received your submission and will follow up with you soon.";
  data._subject = "AMAS 入学申请 [" + (data.program || "") + "] — " + (data.fullName || "");
  data.submittedAt = new Date().toISOString();
  data.lang = currentLang;

  const btn = $("#submitApplication"), label = btn.querySelector("span"), status = $("#applicationStatus");
  const epoch = appOpenEpoch;                 // 这次提交属于哪一次「打开」
  setBusy(btn, true, label);
  status.removeAttribute("data-state");
  try{
    const r = await sendPayload("application", data);
    if(epoch !== appOpenEpoch) return;        // 期间关过又重开：这次响应不再属于眼前的弹窗
    status.dataset.state = "ok";
    status.textContent = t(r.demo ? "application.okDemo" : "application.ok");
    revealStatus(status);
    toast(t(r.demo ? "toast.appliedDemo" : "toast.applied"));
    setTimeout(() => {
      if(epoch !== appOpenEpoch) return;      // 1.8 秒里用户又开了一次，别去关他正在填的那个
      closeApplication();
      appForm.reset();
      showAppStep(1);
    }, 1800);
  }catch(err){
    if(epoch !== appOpenEpoch) return;        // 同理：过期的失败提示不该盖在新一次填写上
    /* 超时单独说。POST 超时意味着**请求可能已经送到了，只是没等到回应** ——
       告诉访客「提交失败，请重试」是不诚实的，照做还可能造成重复申请。
       所以这一支明说无法确认，并建议联系招生同工核实，而不是盲目重投。
       两种情况下填写的内容都原样保留，弹窗不关。 */
    /* 四态，按**能证明的**程度给反馈：
         rejected 4xx 业务拒绝 —— 请求没被接受，确实没送达，可以放心劝重试
         server   5xx / 408    —— 服务端自己出错，**可能已经写入后才失败**，
                                  断言没送达会诱导重投造成重复递交
         timeout  等不到回应   —— 无法确认，可能已经送到
         network  网络层出错   —— 同上
       后三者共用「无法确认」那套说法：成因不同，但用户该做的事一样 ——
       先核实是否收到，再决定要不要重投。 */
    const kind = (err && err.kind) || "network";
    // 只有 4xx 业务拒绝（kind="rejected"）才算能证明没送达。
    // 5xx 与 408 是 kind="server"，服务端可能写入后才失败；network 同理无法确认。
    const proven = kind === "rejected";
    status.dataset.state = proven ? "error" : "warn";
    status.textContent = t(proven ? "application.error"
                         : kind === "timeout" ? "application.timeout"
                         : "application.unsure");
    revealStatus(status);
    toast(t(proven ? "toast.failed" : "toast.timeout"));
  }finally{
    setBusy(btn, false, label);
  }
});


/* ===== 提交结果提示：看得见、且不过期 ===== */
// 弹窗卡片自己带滚动条（max-height:90vh;overflow:auto）。实测最坏但真实的情形 ——
// 用户刚把「提交申请」滚出来就点 —— 38px 的错误提示整条落在卡片可视区之外：
//   按钮在可视区内=true  状态区整体在可视区下方=true  被裁掉=38px
// 也就是提交失败后用户什么反馈都看不到，多半会反复再点。
// block:"nearest" 只做最小滚动，把提示带进最近的那个滚动容器，不打扰已经可见的情形。
function revealStatus(el){ el?.scrollIntoView?.({ block: "nearest" }); }

// 结果提示只描述「刚刚那一次提交」。用户一旦开始改表单，它就过期了 ——
// 还挂在那里会把上一次的结果贴在这一次的输入旁边（实测：咨询提交成功后重新输入姓名，
// 「已收到」仍然挂着）。所以一有输入就清掉，让状态区要么是空的、要么是当前这次的。
function freshenStatusOnEdit(form, status){
  form.addEventListener("input", () => {
    if(!status.dataset.state) return;
    status.textContent = "";
    status.removeAttribute("data-state");
  });
}

/* ===== 咨询表单 ===== */
$("#contactForm").addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.currentTarget;
  /* 在途期间吞掉重复提交。setBusy 只把按钮设成 disabled —— 挡得住点击与回车，
     挡不住不经过按钮的提交（form.requestSubmit()）：本地实测在途时再提交一次会发出第二笔，
     学校邮箱收到两封一样的咨询。与 giving.html、奉献表单同一写法。回归：scripts/test-form-keyboard-resubmit.mjs */
  const busyBtn = form.querySelector('button[type="submit"]');
  if(busyBtn && busyBtn.disabled) return;
  if(!form.checkValidity()){ form.reportValidity(); return; }

  const data = Object.fromEntries(new FormData(form).entries());
  if(data.website){ form.reset(); return; }                // 蜜罐
  delete data.website;
  data._form = "contact-inquiry";
  data._autoresponse = "感谢你联系 AMAS 亚洲宣教神学院！我们已收到你的资料，招生同工会尽快与你联系。Thank you for contacting AMAS — we have received your submission and will follow up with you soon.";
  data._subject = "AMAS 网站咨询 — " + (data.name || "");
  data.submittedAt = new Date().toISOString();
  data.lang = currentLang;

  const btn = form.querySelector('button[type="submit"]'), label = btn.querySelector("span"), status = $("#contactStatus");
  setBusy(btn, true, label);
  status.removeAttribute("data-state");
  try{
    const r = await sendPayload("contact", data);
    status.dataset.state = "ok";
    status.textContent = t(r.demo ? "form.okDemo" : "form.ok");
    revealStatus(status);
    toast(t(r.demo ? "toast.inquiryDemo" : "toast.inquiry"));
    form.reset();
  }catch(err){
    /* 与申请表同一判据：**只有 4xx 业务拒绝（kind="rejected"）才能说确实没送达**。
       5xx / 408（kind="server"）是服务端自己出错，内容可能已经写进去才失败；
       超时与网络错更是连回应都没拿到。这三者一律只说「无法确认」——
       咨询**可能已经送到了**，一概说失败会让访客白交第二份。 */
    // 只有 4xx 业务拒绝才算「能证明没送达」；5xx 与网络异常都只能说无法确认
    const proven = err && err.kind === "rejected";
    status.dataset.state = proven ? "error" : "warn";
    status.textContent = t(proven ? "form.error" : "form.unsure");
    revealStatus(status);
    toast(t(proven ? "toast.failed" : "toast.timeout"));
  }finally{
    setBusy(btn, false, label);
  }
});


// 两个表单都挂上：一旦开始改动，上一次的结果提示就清掉。
freshenStatusOnEdit(appForm, $("#applicationStatus"));
freshenStatusOnEdit($("#contactForm"), $("#contactStatus"));

/* ===== 联系方式：按 CONFIG.contact 渲染，留空的不出现 ===== */
function renderContactMeta(){
  const meta = $("#contactMeta");
  $$("[data-contact-row]", meta).forEach(el => el.remove());
  const rows = [
    ["email",  "contact.emailLabel",  v => `<a href="mailto:${encodeURI(v)}">${escapeHTML(v)}</a>`],
    ["phone",  "contact.phoneLabel",  v => `<a href="tel:${encodeURI(v.replace(/\s/g,""))}">${escapeHTML(v)}</a>`],
    ["phoneCN","contact.phoneCNLabel",v => `<a href="tel:${encodeURI(v.replace(/\s/g,""))}">${escapeHTML(v)}</a>`],
    ["line",   "contact.lineLabel",   v => `${escapeHTML(v)} <button type="button" class="copy-btn" data-copy="${escapeHTML(v)}">${escapeHTML(t("actions.copy"))}</button>`],
    ["wechat", "contact.wechatLabel", v => `${escapeHTML(v)} <button type="button" class="copy-btn" data-copy="${escapeHTML(v)}">${escapeHTML(t("actions.copy"))}</button>`]
  ];
  for(const [key, label, fmt] of rows){
    const v = CONFIG.contact?.[key];
    if(!v) continue;
    const div = document.createElement("div");
    div.setAttribute("data-contact-row", key);
    div.innerHTML = `<span>${escapeHTML(t(label))}</span><b>${fmt(v)}</b>`;
    meta.appendChild(div);
  }
}

/* ===== 打印：先把所有问答展开，打完还原 ===== */
addEventListener("beforeprint", () => $$(".faq-item").forEach(d => {
  d.dataset.wasOpen = d.open ? "1" : "";
  d.open = true;
}));
addEventListener("afterprint", () => $$(".faq-item").forEach(d => {
  d.open = d.dataset.wasOpen === "1";
}));

/* ===== AI 客服 / 留言助手 =====
   规则应答基于站点信息；CONFIG.ai.endpoint 配置后优先走大模型，失败回退规则。 */
const chatFab = $("#chatFab"), chatPanel = $("#chatPanel"), chatBody = $("#chatBody"),
      chatText = $("#chatText"), chatSend = $("#chatSend");
let chatGreeted = false;
let leaveFlow = null;   // null | {step:1|2|3, name, contact}
const chatHistory = [];

function chatMsg(text, who){
  const d = document.createElement("div");
  d.className = "chat-msg " + who;
  d.textContent = text;
  chatBody.appendChild(d);
  chatBody.scrollTop = chatBody.scrollHeight;
  if(who !== "typing") chatHistory.push({ role: who === "user" ? "user" : "assistant", content: text });
  return d;
}
function chatChips(items){
  const wrap = document.createElement("div");
  wrap.className = "chat-chips";
  items.forEach(it => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = it.label;
    b.addEventListener("click", () => { wrap.remove(); it.fn(); });
    wrap.appendChild(b);
  });
  chatBody.appendChild(wrap);
  chatBody.scrollTop = chatBody.scrollHeight;
}
function chatAction(label, fn){ chatChips([{ label, fn }]); }

function openChat(){
  chatEpoch++;                               // 重开即新会话，旧回答不该再插进来
  setChatBusy(false);
  document.documentElement.classList.add("chat-open");
  chatFab.setAttribute("aria-expanded", "true");
  if(!chatGreeted){ chatGreeted = true; chatGreet(); }
  setTimeout(() => chatText.focus(), 220);
}
function closeChat(){
  chatEpoch++;                               // 关掉就把在途那次作废
  setChatBusy(false);
  document.documentElement.classList.remove("chat-open");
  chatFab.setAttribute("aria-expanded", "false");
}
chatFab.addEventListener("click", () =>
  document.documentElement.classList.contains("chat-open") ? closeChat() : openChat());
$("#faqAskAi")?.addEventListener("click", () => openChat());
$("#faqLeaveMsg")?.addEventListener("click", () => { openChat(); startLeaveFlow(); });
$("#consultBtn")?.addEventListener("click", () => openChat());

/* ===== 奉献支持：方式切换 + 通知表单 ===== */
$$(".gtab").forEach(b => b.addEventListener("click", () => {
  $$(".gtab").forEach(x => x.classList.toggle("active", x === b));
  $$(".gpane").forEach(p => p.classList.toggle("active", p.dataset.pane === b.dataset.pane));
}));
$("#givingForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.currentTarget;
  if(!form.checkValidity()) return form.reportValidity();
  const data = Object.fromEntries(new FormData(form).entries());
  data._form = "giving-notice";
  data._subject = "AMAS 奉献通知 — " + (data.name || "");
  data.lang = currentLang;
  const st = $("#givingStatus");
  /* 这张表单此前**完全没有提交锁** —— 连点两次就给学校发两封一样的通知。
     站内其余三处表单本来都有，只有它漏了。 */
  const gbtn = form.querySelector('button[type=submit]');
  if(gbtn && gbtn.disabled) return;
  if(gbtn){ gbtn.disabled = true; gbtn.setAttribute("aria-busy", "true"); }
  st.textContent = t("actions.sending");
  st.removeAttribute("data-state");
  try{
    await sendPayload("giving", data);
    st.dataset.state = "ok";
    st.textContent = t("giving.ok");
    form.reset();
  }catch(err){
    /* 同一判据：只有 4xx 业务拒绝才算确定没送达；5xx / 408 与网络异常
       都只能说无法确认。（注：#givingForm 目前不在任何页面上，这段是死代码，
       保持判据一致是为了将来若重新启用时不走回头路。） */
    // 只有 4xx 业务拒绝才算「能证明没送达」；5xx 与网络异常都只能说无法确认
    const proven = err && err.kind === "rejected";
    st.dataset.state = proven ? "error" : "warn";
    st.textContent = t(proven ? "giving.fail" : "giving.unsure");
  }finally{
    if(gbtn){ gbtn.disabled = false; gbtn.removeAttribute("aria-busy"); }
  }
});

/* ===== 配套 App 入口：CONFIG.app 有地址时渲染 ===== */
/* 构造带来源/评估/画像参数的 App 链接：appUrl("web", {stage:"2"}) */
function appUrl(kind, extra){
  const a = CONFIG.app || {}; const base = a[kind] || a.web; if(!base) return "";
  const q = Object.entries(Object.assign({}, a.params || {}, extra || {})).filter(([,v]) => v !== "" && v != null);
  return q.length ? base + (base.includes("?") ? "&" : "?") + q.map(([k,v]) => k + "=" + encodeURIComponent(v)).join("&") : base;
}
window.appUrl = appUrl;
(function renderAppLinks(){
  const box = $("#appLinks"); if(!box) return;
  const a = CONFIG.app || {};
  const items = [
    a.web && ["🌐 " + t("digital.app.web"), appUrl("web")],
    a.ios && ["🍎 App Store", appUrl("ios")],
    a.android && ["🤖 Android", appUrl("android")]
  ].filter(Boolean);
  if(!items.length){ box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = items.map(([label, href]) =>
    `<a class="app-try" href="${href}" target="_blank" rel="noopener">${label}</a>`).join("");
})();

/* ===== 开学倒计时 ===== */
function refreshCountdown(){
  const el = $("#admCountdown"); if(!el) return;
  const started = Date.now() >= new Date("2026-10-01T00:00:00+07:00").getTime();
  el.textContent = started ? t("admissions.started") : t("admissions.countdown");
}
refreshCountdown();
document.addEventListener("click", e => {
  const b = e.target.closest(".copy-btn");
  if(!b) return;
  navigator.clipboard?.writeText(b.dataset.copy).then(() => toast(t("toast.copied"))).catch(() => {});
});

/* ===== 招生浮标：延时/滚动触发弹出，关闭后当天不再打扰 ===== */
(function(){
  const card = $("#promoCard"), tab = $("#promoTab");
  if(!card || !tab) return;
  const KEY = "amas-promo-dismissed";
  const today = new Date().toISOString().slice(0,10);
  let dismissed = false;
  try{ dismissed = localStorage.getItem(KEY) === today; }catch(e){}
  let shown = false;
  // 手机上卡片展开时，侧边胶囊会被它盖住并由 CSS 显式收起。
  // 焦点必须跟着走，否则键盘访客会停在一个看不见的控件上 —— 这正是本轮在
  // 资源中心修掉的那类问题，不能在这里再造一个。
  function handOver(from, to){
    if(document.activeElement === from || (from.contains && from.contains(document.activeElement))){
      try{ to.focus(); }catch(e){}
    }
  }
  function showCard(){
    if(shown || dismissed) return;
    shown = true; card.classList.remove("out"); card.hidden = false;
    handOver(tab, $("#promoClose"));
  }
  function hideCard(remember){
    // 先播放向左滑出动画，再真正隐藏
    card.classList.add("out");
    setTimeout(() => {
      card.hidden = true; card.classList.remove("out");
      handOver(card, tab);          // 卡片隐藏之后胶囊才重新可见，焦点这时才能交回去
    }, 340);
    if(remember){ dismissed = true; try{ localStorage.setItem(KEY, today); }catch(e){} }
  }
  // 8 秒后自动弹出；或滚过首屏 60% 时弹出
  setTimeout(showCard, 8000);
  addEventListener("scroll", () => { if(scrollY > innerHeight * 0.6) showCard(); }, { passive:true });
  $("#promoClose").addEventListener("click", () => hideCard(true));
  // 侧边标签：开关式——已弹出则收回，已收回则弹出
  tab.addEventListener("click", () => {
    if(!card.hidden){ hideCard(false); return; }
    dismissed = false; shown = false; showCard();
  });
  $("#promoAsk").addEventListener("click", () => { hideCard(false); openChat(); });
  $("#promoApply").addEventListener("click", () => hideCard(false));
  // 打开客服面板或申请弹窗时自动收起，避免遮挡
  document.addEventListener("click", e => {
    if(e.target.closest("#chatFab, [data-open-application]") && !e.target.closest(".promo-card")) card.hidden = true;
  });
})();
$("#uploadToggle")?.addEventListener("click", () => {
  const f = $("#uploadForm");
  f.hidden = !f.hidden;
  $("#uploadToggle").setAttribute("aria-expanded", String(!f.hidden));
  if(!f.hidden) f.scrollIntoView({ behavior: "smooth", block: "center" });
});

/* ===== 上传已填写的申请表：提交前守卫 + 提交后反馈 =====
   这张表单是原生 POST 到 formsubmit（action + target="_blank"），此前**一行 JS 都没有**，
   于是有四个问题，每一个都会让访客白填一次：

   一、accept=".doc,.docx,.pdf" 只是文件选择器的过滤条件，**不是校验**。
       访客在选择框里切到「所有文件」就能挑 .zip / .exe 传出去。
   二、没有任何体积上限。挑个几十 MB 的文件照样发出去，失败与否访客无从得知。
   三、target="_blank" 意味着原页面从头到尾不变。新标签页**一旦被拦截**
       （手机浏览器很常见），访客什么都看不到 —— 和资源中心那个静默失败一模一样。
   四、没有防重复提交。连点两次就给学校发两封邮件。

   **刻意不动投递路径**：站点别处用的是 formsubmit 的 ajax 端点，但那条路带附件能不能
   工作我无法验证（本轮禁止任何真实外发），贸然换掉可能弄坏一条本来能用的路。
   所以这里保持原生 POST 原样，只在它前后加守卫与反馈。 */

/* 客户端体积上限。这是**本站自己的守卫值**，不是对任何外部服务限制的断言；
   收件方是邮箱，附件太大本来就容易被退信。院方要调就改这一个常量。 */
const UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
const UPLOAD_ALLOWED_EXT = ["doc", "docx", "pdf"];

function fmtSize(bytes){
  if(bytes >= 1024 * 1024) return (bytes / 1048576).toFixed(1) + " MB";
  return Math.max(1, Math.round(bytes / 1024)) + " KB";
}

/** 在上传表单里显示一条状态。kind 决定文案；ok=true 时是成功态。 */
function showUploadStatus(form, kind, vars, isOk){
  let box = form.querySelector(".upload-status");
  if(!box){
    box = document.createElement("p");
    box.className = "upload-status";
    box.setAttribute("role", "status");
    box.setAttribute("tabindex", "-1");
    form.appendChild(box);
  }
  // 三态：失败(默认红) / 中性待确认(is-pending) / 成功(is-ok)。
  // 目前没有任何路径使用 is-ok —— 要用它，得先有真正读得到的投递响应。
  box.classList.toggle("is-ok", isOk === true);
  box.classList.toggle("is-pending", isOk === false);
  box.textContent = t(kind, vars || {});
  try{ box.focus({ preventScroll: true }); }catch(e){ box.focus(); }
  revealStatus(box);
  return box;
}
function clearUploadStatus(form){
  const box = form && form.querySelector(".upload-status");
  if(box) box.remove();
}

(function(){
  const form = $("#uploadForm");
  if(!form) return;
  const fileInput = form.querySelector('input[type="file"]');
  const submitBtn = form.querySelector('button[type="submit"]');
  let sending = false;

  // 换了文件或改了任何输入，上一次的结论就不再成立，立刻撤掉
  form.addEventListener("input", () => clearUploadStatus(form));
  if(fileInput) fileInput.addEventListener("change", () => clearUploadStatus(form));

  form.addEventListener("submit", (e) => {
    // 防重复：在途期间的第二次提交直接吞掉，不再发一封
    if(sending){ e.preventDefault(); return; }

    const file = fileInput && fileInput.files && fileInput.files[0];
    if(!file){ return; }                       // 交给 required 的原生校验

    const ext = (file.name.split(".").pop() || "").toLowerCase();
    if(UPLOAD_ALLOWED_EXT.indexOf(ext) < 0){
      e.preventDefault();
      showUploadStatus(form, "upload.badType", { types: UPLOAD_ALLOWED_EXT.join(" / ") });
      return;                                   // 输入全部保留，访客换个文件即可
    }
    if(file.size > UPLOAD_MAX_BYTES){
      e.preventDefault();
      showUploadStatus(form, "upload.tooBig", {
        size: fmtSize(file.size), max: fmtSize(UPLOAD_MAX_BYTES) });
      return;
    }

    /* 先自己开一个具名窗口再把表单投进去 —— 这样才能知道新标签页是不是被拦了。
       直接写 target="_blank" 的话，被拦截时页面毫无反应，访客以为没提交成功。 */
    let win = null;
    try{ win = window.open("", "amasUploadTarget"); }catch(err){ win = null; }
    if(!win){
      e.preventDefault();
      showUploadStatus(form, "upload.popupBlocked");
      return;
    }
    form.target = "amasUploadTarget";

    sending = true;
    submitBtn.disabled = true;
    submitBtn.setAttribute("aria-busy", "true");
    // 中性待确认态，**不用成功样式**：本页只是触发了原生 POST，
    // 响应落在另一个窗口里读不到，说「成功」就是把交接当成了投递结果。
    showUploadStatus(form, "upload.pending", {}, false);
    // 原生 POST 打到新标签页，本页拿不到响应码。给一个可重试的窗口，
    // 免得万一没成功访客被永久锁住。
    setTimeout(() => {
      sending = false;
      submitBtn.disabled = false;
      submitBtn.removeAttribute("aria-busy");
    }, 8000);
  });
})();
$("#chatClose").addEventListener("click", closeChat);
document.addEventListener("keydown", e => {
  if(e.key === "Escape" && !openLayers.length &&
     document.documentElement.classList.contains("chat-open")) closeChat();
});

function chatGreet(){
  chatMsg(t("chat.greeting"), "bot");
  chatChips([
    { label: t("chat.chips.apply"),   fn: () => chatAsk(t("chat.chips.apply")) },
    { label: t("chat.chips.tuition"), fn: () => chatAsk(t("chat.chips.tuition")) },
    { label: t("chat.chips.courses"), fn: () => chatAsk(t("chat.chips.courses")) },
    { label: t("chat.chips.mode"),    fn: () => chatAsk(t("chat.chips.mode")) },
    { label: t("chat.chips.human"),   fn: startHumanFlow },
    { label: t("chat.chips.leave"),   fn: startLeaveFlow }
  ]);
}

/* 站点知识库：test 对中英输入都生效 */
const CHAT_KB = [
  { test: /人工|真人|客服|活人|转人工|human|real\s*person|agent|staff|상담원|사람과|เจ้าหน้าที่|คนจริง/i,
    custom: () => startHumanFlow() },
  { test: /申请|报名|报读|apply|admission|enroll|지원|신청|입학|สมัคร|เข้าเรียน/i,
    reply: () => t("chat.kb.apply"),
    action: () => chatAction(t("actions.applyNow"), () => { closeChat(); openApplication(); }) },
  { test: /学费|费用|多少钱|缴费|tuition|fee|cost|price|등록금|학비|납부|ค่าเล่าเรียน|ค่าเทอม|ค่าใช้จ่าย/i,
    reply: () => t("chat.kb.tuition"),
    action: () => chatAction(t("chat.kb.tuitionBtn"), () => { closeChat(); $("#tuition")?.scrollIntoView({behavior:"smooth"}); }) },
  { test: /课程|课表|科目|course|curriculum|class(es)?\b|과목|커리큘럼|วิชา|รายวิชา/i,
    reply: () => t("chat.kb.courses"),
    action: () => chatAction(t("chat.kb.coursesBtn"), () => { closeChat(); $("#courses")?.scrollIntoView({behavior:"smooth"}); }) },
  { test: /学位|学制|项目|文凭|硕士|博士|b\.?th|m\.?div|dip|program|degree|학위|석사|박사|디플로마|ปริญญา|หลักสูตร/i,
    reply: () => t("chat.kb.programs"),
    action: () => chatAction(t("chat.kb.programsBtn"), () => { closeChat(); $("#programs")?.scrollIntoView({behavior:"smooth"}); }) },
  { test: /线上|线下|上课|开学|时间|授课|online|schedule|start|september|mode|온라인|수업|개강|ออนไลน์|เปิดเรียน|เรียนอย่างไร/i,
    reply: () => t("chat.kb.mode") },
  { test: /联系|微信|电话|邮箱|contact|email|phone|wechat|line\b|연락|문의|전화|이메일|ติดต่อ|โทร|อีเมล/i,
    reply: () => {
      const c = CONFIG.contact || {};
      const rows = [c.email, c.phone, c.line && "Line: " + c.line, c.wechat && ("WeChat: " + c.wechat)].filter(Boolean);
      return rows.length ? t("chat.kb.contact") + "\n" + rows.join("\n") : t("chat.kb.contactEmpty");
    } },
  { test: /学籍|毕业|颁发|文凭|学历|认证|graduat|status|accredit|학적|졸업|인증|สถานภาพ|จบการศึกษา|รับรอง/i,
    reply: () => t("faq.items.2.a") },
  { test: /背景|基础|没学过|零基础|background|beginner|배경|기초|พื้นฐาน|ไม่เคยเรียน/i,
    reply: () => t("faq.items.0.a") },
  { test: /地址|在哪|位置|清迈|泰国|where|location|address|chiang\s*mai|어디|위치|치앙마이|ที่ไหน|ที่ตั้ง|เชียงใหม่/i,
    reply: () => t("chat.kb.location") },
  { test: /视频|介绍|了解|video|introduc|영상|소개|วิดีโอ|แนะนำ/i,
    reply: () => t("chat.kb.video"),
    action: () => chatAction(t("actions.video"), () => { closeChat(); mountVideo(); openLayer(videoModal, $(".video-card", videoModal)); }) }
];

function ruleAnswer(q){
  for(const item of CHAT_KB){
    if(item.test.test(q)){
      if(item.custom){ item.custom(); return true; }
      chatMsg(item.reply(), "bot");
      item.action?.();
      return true;
    }
  }
  return false;
}

/* 人工客服：直接给出同工联系方式（微信/Line 复制、邮件直达） */
function startHumanFlow(){
  chatMsg(t("chat.human.intro"), "bot");
  const c = CONFIG.contact || {};
  const wrap = document.createElement("div");
  wrap.className = "chat-chips";
  const mk = (label, fn) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label;
    b.addEventListener("click", fn);
    wrap.appendChild(b);
  };
  if(c.wechat) mk(t("chat.human.wechat", { id: c.wechat }), () =>
    navigator.clipboard?.writeText(c.wechat).then(() => toast(t("toast.copied"))).catch(() => {}));
  if(c.line) mk(t("chat.human.line", { id: c.line }), () =>
    navigator.clipboard?.writeText(c.line).then(() => toast(t("toast.copied"))).catch(() => {}));
  if(c.email) mk("\ud83d\udce7 " + c.email, () => { location.href = "mailto:" + c.email; });
  chatBody.appendChild(wrap);
  chatMsg(t("chat.human.note"), "bot");
  chatBody.scrollTop = chatBody.scrollHeight;
}

/* 留言流程：姓名 → 联系方式 → 内容 → 提交 */
function startLeaveFlow(){
  leaveFlow = { step: 1 };
  chatMsg(t("chat.leave.askName"), "bot");
  chatText.focus();
}
/** 真正把一条留言发出去。失败时**不丢内容**，给一键重发。
    抽成独立函数就是为了让「重发」能原样再来一次，而不用让访客把三步重走一遍。 */
async function submitLeaveMessage(payload){
  const epoch = chatEpoch;
  const typing = chatMsg("···", "typing bot");
  setChatBusy(true);
  let r = null, err = null;
  try{ r = await sendPayload("chat", payload); }
  catch(e){ err = e; }
  finally{ setChatBusy(false); }

  // 关闭重开 / 切语言之后，这条结果已经不属于眼前这个会话了
  if(epoch !== chatEpoch){ typing.remove(); return; }
  typing.remove();

  if(!err){
    chatMsg(t(r && r.demo ? "chat.leave.doneDemo" : "chat.leave.done"), "bot");
    return;
  }
  /* 按**能证明的**程度给反馈，与站内其余提交路径一致：
       rejected        4xx 业务拒绝 —— 请求没被接受，确实没送出去，可以放心劝重发
       server          5xx / 408    —— 服务端自己出错，留言**可能已经写进去了**，
                                       断言没送出会让学校收到同一条的两份
       timeout/network 没拿到回应   —— 同上，只能说无法确认，不该让人闷头重发 */
  // 只有 4xx 业务拒绝才算「能证明没送达」；5xx 与网络异常都只能说无法确认
    const proven = err && err.kind === "rejected";
  chatMsg(t(proven ? "chat.leave.fail" : "chat.leave.unsure"), "bot");
  // 无论哪种，内容都还在 payload 里；重发用的是同一份，不用重走三步
  chatChips([
    { label: t(proven ? "chat.retry" : "chat.leave.resend"), fn: () => submitLeaveMessage(payload) },
    { label: t("chat.leave.useForm"), fn: () => { closeChat(); openApplication(); } }
  ]);
}

async function advanceLeaveFlow(text){
  if(leaveFlow.step === 1){
    leaveFlow.name = text; leaveFlow.step = 2;
    chatMsg(t("chat.leave.askContact"), "bot");
  } else if(leaveFlow.step === 2){
    leaveFlow.contact = text; leaveFlow.step = 3;
    chatMsg(t("chat.leave.askContent"), "bot");
  } else {
    const data = {
      _form: "chat-message",
      _subject: "AMAS 网站留言 — " + leaveFlow.name,
      _autoresponse: "感谢你联系 AMAS 亚洲宣教神学院！我们已收到你的资料，招生同工会尽快与你联系。Thank you for contacting AMAS — we have received your submission and will follow up with you soon.",
      name: leaveFlow.name, contact: leaveFlow.contact, message: text,
      submittedAt: new Date().toISOString(), lang: currentLang
    };
    leaveFlow = null;
    await submitLeaveMessage(data);
  }
}

/* 一次问答最多等多久。没有上限的话，端点一挂住，「···」会永远转下去，
   而用户的问题已经被清空了 —— 既等不到回答，也没法原样再问一次。 */
const CHAT_TIMEOUT = 12000;

/* 世代令牌。关闭聊天、重新打开、切换语言时都会 +1。
   在途的回答回来时先比对，对不上就丢弃 —— 否则上一轮的回答会插进新会话里，
   看起来就像助手答非所问。 */
let chatEpoch = 0;
let chatBusy = false;

/** 提问期间锁住输入与发送键。不锁的话连按回车会并发出多个请求、多个「···」。 */
function setChatBusy(on){
  chatBusy = on;
  if(chatSend){ chatSend.disabled = on; chatSend.setAttribute("aria-busy", on ? "true" : "false"); }
  if(chatText){ chatText.readOnly = on; }
}

/** 超时/出错后把问题放回输入框，并给一个明确的「重试」按钮。
    用户不用重新打字，也不用猜「刚才那句到底发出去没有」。 */
function chatOfferRetry(question){
  chatMsg(t("chat.timeout"), "bot");
  chatChips([
    { label: t("chat.retry"), fn: () => chatAsk(question) },
    { label: t("chat.chips.leave"), fn: startLeaveFlow }
  ]);
  if(chatText && !chatText.value) chatText.value = question;   // 原样保留，可直接改了再问
}

/** 返回 "ok" / "fail"（可回退规则应答）/ "timeout"（等不到回应，明确告知并允许重试）。 */
async function aiAnswer(q){
  const epoch = chatEpoch;
  const typing = chatMsg("···", "typing bot");
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; if(ctl) ctl.abort(); }, CHAT_TIMEOUT);
  try{
    const res = await fetch(CONFIG.ai.endpoint, {
      method: "POST", headers: CONFIG.ai.headers,
      body: JSON.stringify({ messages: chatHistory.slice(-12) }),
      signal: ctl ? ctl.signal : undefined
    });
    clearTimeout(timer);
    if(!res.ok) throw new Error("HTTP " + res.status);
    const j = await res.json();
    // 令牌对不上：这次回答属于已经结束的那一轮会话，直接丢弃，不插进新会话
    if(epoch !== chatEpoch){ typing.remove(); return "stale"; }
    typing.remove();
    if(j.reply){ chatMsg(String(j.reply), "bot"); return "ok"; }
    throw new Error("no reply");
  }catch(e){
    clearTimeout(timer);
    typing.remove();
    if(epoch !== chatEpoch) return "stale";
    return timedOut ? "timeout" : "fail";
  }
}

async function chatAsk(text){
  text = text.trim();
  if(!text) return;
  if(chatBusy) return;                      // 在途期间不再并发提问
  chatMsg(text, "user");
  chatText.value = "";
  if(leaveFlow){ advanceLeaveFlow(text); return; }
  if(CONFIG.ai.endpoint){
    setChatBusy(true);
    let r;
    try{ r = await aiAnswer(text); }
    finally{ setChatBusy(false); }          // 无论如何都要解锁，不能把人锁死
    if(r === "ok" || r === "stale") return; // stale：这轮已作废，什么都不做
    if(r === "timeout"){ chatOfferRetry(text); return; }
    // r === "fail"：端点答不了，照旧回退到规则应答
  }
  if(!ruleAnswer(text)){
    chatMsg(t("chat.fallback"), "bot");
    chatChips([{ label: t("chat.chips.leave"), fn: startLeaveFlow }]);
  }
}
chatSend.addEventListener("click", () => chatAsk(chatText.value));
chatText.addEventListener("keydown", e => { if(e.key === "Enter") chatAsk(chatText.value); });

/* ===== 收尾 ===== */
$("#copyrightYear").textContent = Math.max(2026, new Date().getFullYear());
if(window.matchMedia("(min-width:700px)").matches) $(".faq-item")?.setAttribute("open","");
applyLanguage(currentLang);


/* ===== 官网动态内容：线上课堂、开学导言、公开公告、各班开课状态（0041 site_public，2026-10-26）=====
   读不到（没配置 / 网络不通 / 超时）就什么都不改：页面保持写死的文字，不出现半截的块。 */
(function siteBoard(){
  if(!(window.SUPA_IS_FILLED && window.SUPA_IS_FILLED())) return;
  const S = window.SUPA;
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = setTimeout(() => ctl && ctl.abort(), 8000);
  fetch(S.url + "/rest/v1/rpc/site_public", { method: "POST", signal: ctl ? ctl.signal : undefined,
    headers: { apikey: S.anonKey, Authorization: "Bearer " + S.anonKey, "Content-Type": "application/json" }, body: "{}" })
    .then(r => r.ok ? r.json() : null)
    .then(d => { clearTimeout(timer); if(d && typeof d === "object") renderSiteBoard(d); })
    .catch(() => clearTimeout(timer));
})();

/* 「10月班」→ 各语言的班名；认不出的原样用 */
const PHASE = { zh:{ enrolling:"招生中", in_session:"已开课", finished:"已结业" },
                en:{ enrolling:"enrolling", in_session:"in session", finished:"completed" },
                ko:{ enrolling:"모집 중", in_session:"개강", finished:"수료" },
                th:{ enrolling:"รับสมัคร", in_session:"เปิดเรียนแล้ว", finished:"จบแล้ว" } };
function cohortName(name, lang){
  const m = /^(\d{1,2})月班$/.exec(name || "");
  if(!m) return name;
  const n = Number(m[1]);
  if(lang === "en") return ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][n - 1] + " class";
  if(lang === "ko") return n + "월반";
  if(lang === "th") return "รุ่น " + ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."][n - 1];
  return name;
}
function cohortLine(c, lang){
  const ph = (PHASE[lang] || PHASE.zh)[c.phase] || c.phase;
  return lang === "zh" ? cohortName(c.name, lang) + ph : lang === "en" ? cohortName(c.name, lang) + ": " + ph : cohortName(c.name, lang) + " " + ph;
}
let STATIC_BTH_DESC = null;
function renderSiteBoard(d){
  /* 1) 开课状态：改四种语言的词条，再按当前语言重刷一遍 */
  const cs = Array.isArray(d.cohorts) ? d.cohorts : [];
  if(cs.length){
    if(!STATIC_BTH_DESC){ STATIC_BTH_DESC = {}; Object.keys(i18n).forEach(l => { STATIC_BTH_DESC[l] = i18n[l]["programs.items.bth.desc"] || ""; }); }
    Object.keys(i18n).forEach(lang => {
      const lines = cs.map(c => cohortLine(c, lang));
      const one = lines.join(" · ");
      i18n[lang]["herometa.startVal"] = lines.join("\n");
      i18n[lang]["admissions.facts.startValue"] = one;
      i18n[lang]["admissions.started"] = one;
      i18n[lang]["admissions.countdown"] = one;
      /* 项目卡：写死的版本前两段是开课状态，换掉它们，后面「100 学分 · …」保留 */
      const rest = STATIC_BTH_DESC[lang].split(" · ").slice(2).join(" · ");
      i18n[lang]["programs.items.bth.desc"] = rest ? one + " · " + rest : one;
    });
  }
  /* 2) 线上课堂 */
  const lv = d.live_class || {}, lc = $("#liveClass");
  if(lc && lv.enabled && /^https:\/\//i.test(lv.url || "")){
    $("#liveTitle").textContent = lv.title || "";
    $("#liveWhen").textContent = lv.schedule || "";
    const ids = [lv.meeting_id ? "{id}: " + lv.meeting_id : "", lv.passcode ? "{pw}: " + lv.passcode : ""].filter(Boolean).join("   ");
    $("#liveIds").dataset.tpl = ids;
    $("#liveJoin").href = lv.url;
    $("#liveGuest").hidden = !lv.allow_guests;
    lc.hidden = false;
  }
  /* 3) 开学导言视频 */
  const vd = d.intro_video || {}, vc = $("#liveVideo");
  const yt = /^https:\/\//i.test(vd.youtube || "") ? vd.youtube : "", cn = /^https:\/\//i.test(vd.china || "") ? vd.china : "";
  if(vc && vd.enabled && (yt || cn)){
    $("#videoTitle").textContent = vd.title || "";
    $("#videoDesc").textContent = vd.desc || "";
    if(yt){ $("#videoYt").href = yt; $("#videoYt").hidden = false; }
    if(cn){ $("#videoCn").href = cn; $("#videoCn").hidden = false; }
    vc.hidden = false;
  }
  /* 4) 公开公告（最多 3 条） */
  const an = Array.isArray(d.announcements) ? d.announcements.slice(0, 3) : [], ac = $("#liveAnn");
  if(ac && an.length){
    $("#annList").innerHTML = an.map(a => "<li><b>" + (a.pinned ? "📌 " : "") + escapeHTML(a.title || "") + "</b>" +
      (a.body ? "<span>" + escapeHTML(a.body) + "</span>" : "") + "</li>").join("");
    ac.hidden = false;
  }
  const board = $("#liveBoard");
  if(board) board.hidden = !$$(".live-card", board).some(x => !x.hidden);
  // Announcement refresh does not mean the user changed language.
  applyLanguage(currentLang, true);
}
