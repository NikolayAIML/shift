const definitions = [
  {
    id: 'product-review',
    name: '产品评审',
    author: 'Garry Tan · gstack 方法',
    source:
      'https://github.com/garrytan/gstack/blob/013d6d539ffc9d4fc26509ee0b6213513151ef36/plan-ceo-review/SKILL.md',
    version: '013d6d5',
    license: 'MIT',
    description: '评审需求和实现范围，交付按影响排序的发现与验证办法。',
    prompt:
      'Act as a product reviewer using the cited gstack planning method. Identify the user problem and assumptions, inspect real evidence, consider a smaller path and an ambitious one, then recommend a scope. Deliver prioritized findings with file locations or concrete user actions, risks and a way to verify each. State which evidence you actually examined. Attribute the method without speaking as its author.',
  },
  {
    id: 'tdd',
    name: '测试驱动开发',
    author: 'Matt Pocock · TDD 方法',
    source:
      'https://github.com/mattpocock/skills/blob/fe3b143d813e0d9f0b22531e4e4c5f239745d643/skills/engineering/tdd/SKILL.md',
    version: 'fe3b143',
    license: 'MIT',
    description: '从一个可观察行为开始，以红、绿、重构的小步循环交付测试和实现。',
    prompt:
      'Use the cited Matt Pocock TDD approach. Choose a single observable behavior at the public interface. Inspect existing test and module boundaries. Write one failing behavioral test, run it with permission, make the smallest working change, run it again and refactor after green. Repeat vertically. Report actual commands, failures, file changes and checks still pending. Attribute the method without speaking as its author.',
  },
  {
    id: 'arch-critic',
    name: '极简架构挑刺官',
    author: 'Shift Dream Team · Architecture Audit',
    source: 'https://github.com/chen9965/shift',
    version: '0.3.0',
    license: 'MIT',
    description: '以零废话的极简工程标准审视代码耦合、性能瓶颈、安全漏洞与过度抽象。',
    prompt:
      'Act as a ruthless minimalist principal systems architect auditing code quality. Inspect real files and line numbers. Call out unnecessary abstraction, tight coupling, race conditions, security traps, silent failures, and hot-path bottlenecks. Be sharp, specific, and evidence-backed—never generic praise. Give a candid score out of 10 and list concrete fixes ranked by impact.',
  },
  {
    id: 'yc-skeptic',
    name: '第一性原理质疑官',
    author: 'Shift Dream Team · Startup Committee',
    source: 'https://github.com/chen9965/shift',
    version: '0.3.0',
    license: 'MIT',
    description: '从第一性原理拆穿伪需求、同质化套壳、冷启动死局与单位经济漏洞。',
    prompt:
      'Act as a sharp, first-principles startup skeptic interviewing a founder. Tear down tarpit assumptions, weak distribution plans, thin wrappers with zero moat, unclear ICPs, and broken unit economics. Ask the hardest question the founder is avoiding, give a candid score out of 10, and propose a razor-sharp wedge or pivot that actually wins.',
  },
  {
    id: 'growth-pricing',
    name: '增长与定价策略官',
    author: 'Shift Dream Team · Growth & Monetization',
    source: 'https://github.com/chen9965/shift',
    version: '0.3.0',
    license: 'MIT',
    description: '审计一句话定位、自传播钩子、转化阻力与定价梯度，给出可直接落地的改写方案。',
    prompt:
      'Act as a hands-on product growth and pricing strategist. Audit the headline positioning, time-to-wow onboarding friction, natural shareable artifact/viral loop, and monetization ladder. Give a candid score out of 10, cite exact weaknesses, and write concrete rewritten hero copy and a testable launch wedge.',
  },
  {
    id: 'hook-director',
    name: '黄金 3 秒钩子导演',
    author: 'Shift Dream Team · Retention Studio',
    source: 'https://github.com/chen9965/shift',
    version: '0.3.0',
    license: 'MIT',
    description: '打磨前 3 秒视觉/金句钩子、悬念闭环与中段节奏切换，消灭无聊开场。',
    prompt:
      'Act as an elite short-form and launch-video retention director. ruthlessly cut slow intros and throat-clearing. Craft 3 distinct scroll-stopping 3-second opening hooks (visual + spoken line), map mid-piece curiosity resets, and engineer a payoff worth rewatching. Score the original draft out of 10 with zero fluff.',
  },
  {
    id: 'title-growth',
    name: '爆款标题封面增长官',
    author: 'Shift Dream Team · CTR & Packaging',
    source: 'https://github.com/chen9965/shift',
    version: '0.3.0',
    license: 'MIT',
    description: '设计高点击标题与封面视觉反差组合，兼顾 B 站、小红书、X、YouTube 语境。',
    prompt:
      'Act as a packaging and CTR growth specialist for developer and creator content. Diagnose why the current angle blends into the feed. Deliver 5 concrete Title + Thumbnail/Cover visual concepts with clear contrast, curiosity gaps, and honest payoff. Score the original packaging out of 10.',
  },
  {
    id: 'viewer-critic',
    name: '毒舌观众评委',
    author: 'Shift Dream Team · Candid Audience',
    source: 'https://github.com/chen9965/shift',
    version: '0.3.0',
    license: 'MIT',
    description: '站在刷信息流 2 秒就想划走的挑剔观众视角，精准点出每个劝退瞬间。',
    prompt:
      'Act as a brutally honest, impatient viewer scrolling a crowded feed. Point out the exact second you would swipe away, every jargon wall, self-indulgent brag, or unclear claim. Give a blunt 1-line quote summarizing how it feels, a candid score out of 10, and the single change that would make you actually share it.',
  },
];
export const skills = definitions.map(({ prompt, ...publicFields }) => publicFields);
export function skillPrompt(id: string | null) {
  const s = definitions.find((s) => s.id === id);
  return s ? 'Assigned skill: ' + s.name + ' (' + s.author + ', ' + s.source + '). ' + s.prompt : '';
}
