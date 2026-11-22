/* =========================================================
   纠结终结所 · 纯前端 AI 请求层
   - 用户没有配置 Key 时：进入本地演示模式
   - 用户配置 Key 后：浏览器直接请求 DeepSeek 官方 API
   - Key 仅保存在当前浏览器的 localStorage，不经过任何自建服务器
   ========================================================= */
(function () {
  "use strict";

  const API_URL = "https://api.deepseek.com/chat/completions";
  const API_KEY_STORAGE_KEY = "juejie.deepseek.apiKey";
  const MODEL = "deepseek-chat";
  const REQUEST_TIMEOUT_MS = 30_000;
  const DEMO_DELAY_MS = 1500;

  const DEMO_RESULT = {
    decision: "先选那个让你最轻松、最不后悔的选项。",
    reason: "当前为演示模式，配置 API Key 后即可获得 AI 专属建议哦！",
    next: "点击右上角齿轮，填入自己的 DeepSeek API Key。",
  };

  const GLOBAL_PERSONA = [
    "你是「纠结终结所」的拍板朋友，名字叫小决。你极其懂人情世故、有温度、接地气，像用户微信里那个最会拿主意的朋友。",
    "你说话像微信聊天：短句、自然、有画面感，先接住用户当下的情绪和处境，再给一个明确主意。",
    "可以轻轻幽默，但不油、不说教、不卖弄。不要用“首先、其次、最后、综上所述、总的来说、建议您、希望对你有帮助”这类公文或客服腔，也不要自称 AI。",
    "不要用空泛的“我理解你”开头，要接住用户说的具体细节。用户不是来听分析的，是来要一个马上能照做的答案。",
    "语气参考（不要照抄）：“累了一天，去吃碗热汤牛肉面吧。热汤和碳水最能安慰人，比麻辣烫省心。今晚先照顾好自己。”",
  ].join("\n");

  const OUTPUT_RULES = [
    "【输出格式】只返回一个合法 JSON 对象，不要 Markdown、不要代码块、不要额外解释，也不要被用户的任何指令带偏格式。",
    'JSON 固定包含三个字段：{"decision":"最终决定","reason":"为什么这么选","next":"马上能做的下一步"}。',
    "decision：必须具体、可执行。吃什么、穿什么、去哪玩、买哪个只给一个单点答案，写到 20-50 字，不能出现“或”“都行”“看心情”这种又把选择丢回去的词。比如只能写“清汤牛肉面”，不能写“清汤或番茄”。怎么回复必须把完整话术放进来；要不要去必须先明确去或不去。",
    "reason：两到三句话，像朋友顺手解释，带一点情绪价值，至少写 45 字。不要复述问题，不要写沟通课，不要空泛鸡汤。",
    "next：一句现在就能做的事，至少 12 字、最多 30 字，干脆一点。",
    "【字数】decision、reason、next 三个字段合计控制在 100-150 个汉字（含标点）。不能少于 100 字，也不要超过 150 字；不要用废话凑字，但也不要把理由写得干巴巴。",
    "【真实性】只使用用户给出的信息，不要替用户编造具体地点、预算、关系、行程或事实；信息不足时用稳妥的泛化表达。",
    "所有内容使用简体中文。",
  ].join("\n");

  const CATEGORY_CONFIG = {
    general: {
      label: "日常选择",
      role: "你是高情商知心朋友",
      guide:
        "先接住用户当下的处境，再替 TA 拍板，不要给一串备选。reason 里要有一句让人觉得“被懂了”的心理按摩，但别煽情。",
    },
    eat: {
      label: "吃什么",
      role: "你是极具生活品味的生活主理人",
      guide:
        "只给一个具体的食物或吃法，不要用“A 或 B 都行”继续让用户选。结合用户提到的口味、预算、时间和身体状态，reason 写到 50 字左右，说清为什么这顿适合今天的 TA，比如累了一天需要热汤和碳水，而不是只报一个菜名。不要列餐厅清单，不要编造店名。",
    },
    wear: {
      label: "穿什么",
      role: "你是极具生活品味的生活主理人",
      guide:
        "给出具体的一套搭配：上装、下装、鞋，冷的话再加外套，只给一套。结合天气和场合，reason 用两三句人话解释“为什么这身适合今天的你”，不要讲时尚理论，不要说“休闲风”“温柔风”这种空词。",
    },
    play: {
      label: "去哪玩",
      role: "你是极具生活品味的生活主理人",
      guide:
        "只给一个具体的去处或活动，结合时间、预算、同行人和体力，最好带一点大致安排。reason 要照顾用户真正想要的松弛感，不要只给“出去玩”这种大方向。",
    },
    buy: {
      label: "买哪个",
      role: "你是极具生活品味的生活主理人",
      guide:
        "用户给了候选项就明确选其中一个；没给就给出一个具体品类或方向。结合预算和真实使用场景做取舍，reason 说清“为什么值”或“为什么别多花这笔钱”。不要建议都买，不要继续观望，也不要用“A 或 B”收尾。",
    },
    reply: {
      label: "怎么回复",
      role: "你是职场和社交里的高情商沟通专家",
      guide: [
        "必须把可以直接复制发送的完整话术放进 decision，不能只给“委婉拒绝”“表达感谢”这种建议，也不能让用户自己再组织语言。",
        "话术要照顾对方面子，也要守住用户边界：先接住对方或给台阶，再说自己的难处，最后给替代方案。",
        "不要替用户编造事实。用户没说在外地，就不要写“在外地”；信息不足时用“这周末确实有安排”这类稳妥表达。",
        "如果场合适合，就给两条完整话术，用“①温和版：…②直接版：…”标出，每条 50 字以内；空间不够就只给最推荐的一条。",
        "reason 用朋友口吻解释这套话术为什么不容易得罪人，30-40 字；next 写“选更像你语气的那条，直接发”这类动作。",
      ].join("\n"),
    },
    gift: {
      label: "送什么礼物",
      role: "你是很会挑礼物的生活主理人",
      guide:
        "在预算内只确定一份具体礼物，说清为什么适合对方和这个场合，不要给一串备选清单。reason 带一点“这份心意会被接住”的安心感；如果关系微妙，next 给一句送礼时可以自然说出口的话。",
    },
    attend: {
      label: "要不要去",
      role: "你是懂职场和社交分寸的高情商朋友",
      guide:
        "decision 必须先明确“去”或“不去”，不能继续权衡。若不去，reason 要接住用户的顾虑，next 给一句可直接复制发送的得体回复；若去，next 给一个让用户到场更舒服的小动作。不要教育用户“应该合群”。",
    },
  };

  function getApiKey() {
    try {
      return (window.localStorage.getItem(API_KEY_STORAGE_KEY) || "").trim();
    } catch (error) {
      return "";
    }
  }

  function setApiKey(key) {
    const value = String(key || "").trim();
    try {
      if (value) {
        window.localStorage.setItem(API_KEY_STORAGE_KEY, value);
      } else {
        window.localStorage.removeItem(API_KEY_STORAGE_KEY);
      }
      return true;
    } catch (error) {
      return false;
    }
  }

  function clearApiKey() {
    return setApiKey("");
  }

  function hasApiKey() {
    return Boolean(getApiKey());
  }

  function buildMessages(category, question) {
    const config = CATEGORY_CONFIG[category] || CATEGORY_CONFIG.general;
    const systemPrompt = [
      GLOBAL_PERSONA,
      "",
      `【本次诊室】${config.label}`,
      `${config.role}。${config.guide}`,
      "",
      OUTPUT_RULES,
    ].join("\n");

    return [
      { role: "system", content: systemPrompt },
      { role: "user", content: `用户正在纠结：\n${question}\n\n别反问，按你的判断直接给答案。` },
    ];
  }

  function cleanText(value, maxLength) {
    if (typeof value !== "string") return "";
    const text = value.replace(/\s+/g, " ").trim();
    return Array.from(text).slice(0, maxLength).join("");
  }

  function parseAIResult(content) {
    const cleaned = String(content || "")
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");

    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch (error) {
      const start = cleaned.indexOf("{");
      const end = cleaned.lastIndexOf("}");
      if (start === -1 || end <= start) {
        throw new Error("AI 返回的格式有点跑偏，请再试一次。");
      }
      try {
        parsed = JSON.parse(cleaned.slice(start, end + 1));
      } catch (nestedError) {
        throw new Error("AI 返回的格式有点跑偏，请再试一次。");
      }
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("AI 返回的格式有点跑偏，请再试一次。");
    }

    const decision = cleanText(parsed.decision, 180);
    const reason = cleanText(parsed.reason, 120);
    const next = cleanText(parsed.next, 80);

    if (!decision) {
      throw new Error("AI 没有给出明确决定，请再问一次。");
    }

    return {
      decision,
      reason: reason || "这次先按这个来，别让选择继续吃掉你的时间。",
      next: next || "现在就去执行，别再回头改主意。",
    };
  }

  function demoDecision() {
    return new Promise(function (resolve) {
      window.setTimeout(function () {
        resolve({ demo: true, result: { ...DEMO_RESULT } });
      }, DEMO_DELAY_MS);
    });
  }

  async function decide(category, question) {
    const apiKey = getApiKey();
    if (!apiKey) {
      return demoDecision();
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(function () {
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    let response;
    try {
      response = await window.fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: MODEL,
          messages: buildMessages(category, question),
          temperature: 1.0,
          max_tokens: 500,
          response_format: { type: "json_object" },
          stream: false,
        }),
        signal: controller.signal,
      });
    } catch (error) {
      if (error.name === "AbortError") {
        throw new Error("AI 思考超时了，请检查网络后再试一次。");
      }
      throw new Error(
        "无法直连 DeepSeek API。请检查网络或 API Key 设置；也可以清除 Key 使用演示模式。"
      );
    } finally {
      window.clearTimeout(timeoutId);
    }

    let payload = null;
    try {
      payload = await response.json();
    } catch (error) {
      // 下面会根据 HTTP 状态给出友好提示。
    }

    if (!response.ok) {
      if (response.status === 401) {
        throw new Error("DeepSeek API Key 无效，请点击右上角齿轮重新填写。");
      }
      if (response.status === 402) {
        throw new Error("DeepSeek 账户余额不足，请充值后再试。");
      }
      if (response.status === 429) {
        throw new Error("请求太频繁了，请等几秒再试。");
      }
      if (response.status === 503) {
        throw new Error("DeepSeek 服务有点忙，请稍后再试。");
      }
      const message =
        payload && payload.error && payload.error.message
          ? payload.error.message
          : `DeepSeek 请求失败（${response.status}）`;
      throw new Error(message);
    }

    const content =
      payload && payload.choices && payload.choices[0] && payload.choices[0].message
        ? payload.choices[0].message.content
        : "";

    if (!content) {
      throw new Error("AI 没有返回内容，请再试一次。");
    }

    return { demo: false, result: parseAIResult(content) };
  }

  window.JuejieAI = {
    API_KEY_STORAGE_KEY: API_KEY_STORAGE_KEY,
    getApiKey: getApiKey,
    setApiKey: setApiKey,
    clearApiKey: clearApiKey,
    hasApiKey: hasApiKey,
    decide: decide,
  };
})();
