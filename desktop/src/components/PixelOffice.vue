<script setup lang="ts">
import { computed } from 'vue';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Flame,
  Radio,
  ShieldAlert,
  Sparkles,
  Terminal,
} from '@lucide/vue';
import AgentPortrait from './AgentPortrait.vue';
import type { TeamRun, TeamTask, Worker } from '@/types/protocol';
import type { VerdictData } from '../../../src/shared/verdict';
import { formatToolDisplayName, formatTokenCount } from '@/utils/format';
import { getPresetBadge, useI18n } from '@/i18n';

const props = defineProps<{
  run: TeamRun;
  verdict?: VerdictData | null;
  currentSession?: string | null;
}>();

const emit = defineEmits<{
  task: [id: string];
  session: [id: string];
  openVerdict: [];
}>();

const { t } = useI18n();

interface OfficeSeat {
  task: TeamTask;
  worker: Worker | undefined;
  slot: number;
  avatarSeed: string;
  name: string;
  role: string;
  model: string;
  state: 'idle' | 'working' | 'waiting' | 'settled';
  tone: 'queued' | 'running' | 'approval' | 'completed' | 'failed';
  bubble: string;
  score: number | null;
  isLead: boolean;
  sessionId: string | null;
  toolName: string | null;
  isDangerous: boolean;
}

const presetBadge = computed(() => getPresetBadge(props.run.preset));

const isLive = computed(
  () => props.run.status === 'running' || props.run.status === 'planning',
);

const completedCount = computed(
  () => props.run.tasks.filter((task) => task.status === 'completed').length,
);

const runningCount = computed(
  () => props.run.tasks.filter((task) => task.status === 'running').length,
);

const progressPct = computed(() => {
  if (!props.run.tasks.length) return 0;
  return Math.round((completedCount.value / props.run.tasks.length) * 100);
});

const studioTitle = computed(() => {
  switch (props.run.preset) {
    case 'roast-code':
      return t('代码毒舌评审室 · CODE ROAST ROOM', 'CODE ROAST STUDIO · LIVE WAR ROOM');
    case 'yc-pitch':
      return t('YC 投委会审讯室 · PITCH WAR ROOM', 'YC PITCH WAR ROOM · LIVE PANEL');
    case 'content-studio':
      return t('爆款内容演播室 · VIRAL STUDIO', 'VIRAL CONTENT STUDIO · LIVE DESK');
    case 'arena':
      return t('Shift Arena 对抗作战室 · ARENA FLOOR', 'SHIFT ARENA · PARALLEL WAR ROOM');
    default:
      return t('Shift 像素并行工作室 · LIVE OFFICE', 'SHIFT PIXEL STUDIO · LIVE OFFICE');
  }
});

function shortSnippet(raw: string | undefined, max = 72): string {
  if (!raw) return '';
  const cleaned = raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#+\s*/gm, '')
    .replace(/[*_`>-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned.length > max ? `${cleaned.slice(0, max - 1)}…` : cleaned;
}

const seats = computed<OfficeSeat[]>(() => {
  const workersById = new Map(props.run.workers.map((w, idx) => [w.id, { worker: w, slot: idx + 1 }]));
  const criticById = new Map((props.verdict?.critics ?? []).map((c) => [c.id, c]));

  return props.run.tasks.map((task, idx) => {
    const entry = workersById.get(task.workerId);
    const worker = entry?.worker;
    const slot = entry?.slot ?? idx + 1;
    const latest = task.attempts.at(-1);
    const attention = props.run.attention?.[task.id];
    const hasApproval = Boolean(attention?.approval);
    const isDangerous = attention?.pendingApproval?.risk === 'dangerous';
    const isLead =
      task.id === props.run.finalArtifactTaskId ||
      (task.dependsOn.length >= 2 &&
        !props.run.tasks.some((other) => other.dependsOn.includes(task.id)));

    const critic = criticById.get(task.id) ?? criticById.get(task.workerId);

    let state: OfficeSeat['state'] = 'idle';
    let tone: OfficeSeat['tone'] = 'queued';
    let bubble = '';

    if (hasApproval) {
      state = 'waiting';
      tone = 'approval';
      const toolLabel = attention?.pendingApproval?.name || attention?.tool || t('操作', 'action');
      bubble = isDangerous
        ? t(`高危确认：${toolLabel}`, `High-risk check: ${toolLabel}`)
        : t(`请批准：${toolLabel}`, `Approval needed: ${toolLabel}`);
    } else if (task.status === 'running') {
      state = 'working';
      tone = 'running';
      if (attention?.tool) {
        bubble = `${formatToolDisplayName(attention.tool)}…`;
      } else if (isLead) {
        bubble = t('正在汇总全员裁决与评分卡…', 'Synthesizing final verdict card…');
      } else {
        bubble = t('正在深度审视与找茬中…', 'Inspecting evidence & sharpening critique…');
      }
    } else if (task.status === 'completed') {
      state = 'settled';
      tone = 'completed';
      if (isLead && props.verdict) {
        bubble = `${props.verdict.verdict} · ${props.verdict.score.toFixed(1)}/10`;
      } else if (critic?.quote) {
        bubble = `“${critic.quote}”`;
      } else {
        bubble = shortSnippet(latest?.result, 76) || t('已完成交付', 'Delivery complete');
      }
    } else if (task.status === 'failed' || task.status === 'interrupted') {
      state = 'waiting';
      tone = 'failed';
      bubble = latest?.error ? shortSnippet(latest.error, 68) : t('执行中断，点击重试', 'Interrupted — click to retry');
    } else {
      state = 'idle';
      tone = 'queued';
      const waitingDeps = task.dependsOn.some(
        (depId) => props.run.tasks.find((p) => p.id === depId)?.status !== 'completed',
      );
      bubble = waitingDeps
        ? t('等待前排成员提交结论…', 'Waiting for Wave 1 reviews…')
        : t('在工位待命中…', 'Ready at desk…');
    }

    return {
      task,
      worker,
      slot,
      avatarSeed: worker?.employeeId || worker?.avatarSeed || `shift-seat-${worker?.id || task.id}`,
      name: worker?.name || task.title || `${t('席位', 'Seat')} ${slot}`,
      role: worker?.role || task.title || (isLead ? t('终审席', 'Lead Judge') : t('执行席', 'Specialist')),
      model: latest?.reportedModel || worker?.model || '',
      state,
      tone,
      bubble,
      score: isLead && props.verdict ? props.verdict.score : critic?.score ?? null,
      isLead,
      sessionId: latest?.sessionId ?? null,
      toolName: attention?.tool ?? null,
      isDangerous,
    };
  });
});

const deskSeats = computed(() => {
  const nonLeads = seats.value.filter((s) => !s.isLead);
  return nonLeads.length > 0 ? nonLeads : seats.value;
});

const leadSeat = computed<OfficeSeat | null>(() => {
  const leads = seats.value.filter((s) => s.isLead);
  return leads.length === 1 && deskSeats.value.length > 0 ? leads[0]! : null;
});

const waveLabel = computed(() => {
  if (props.run.status === 'completed') return t('全员结案 · 裁决卡已出炉', 'ALL CLEAR · VERDICT READY');
  if (props.run.status === 'failed') return t('部分席位异常 · 点击排查', 'ATTENTION NEEDED');
  if (props.run.status === 'cancelled') return t('已停止协作', 'STOPPED');
  if (leadSeat.value?.tone === 'running') {
    return t('第 2 波 · 圆桌终审合议中', 'WAVE 2 · ROUNDTABLE VERDICT');
  }
  if (runningCount.value > 0) {
    return t(
      `第 1 波 · ${runningCount.value} 位成员并行开工中`,
      `WAVE 1 · ${runningCount.value} AGENTS WORKING IN PARALLEL`,
    );
  }
  return t('正在调度像素团队…', 'DISPATCHING DREAM TEAM…');
});

const totalTokensLabel = computed(() => {
  const exec = props.run.execution;
  if (!exec?.reported) return '';
  const total = (exec.input ?? 0) + (exec.output ?? 0);
  return formatTokenCount(total) ? `${formatTokenCount(total)} tok` : '';
});

const costLabel = computed(() => {
  const exec = props.run.execution;
  if (!exec?.priced) return '';
  return `$${exec.usd < 0.01 ? exec.usd.toFixed(4) : exec.usd.toFixed(3)}`;
});
</script>

<template>
  <section class="po-shell" :aria-label="t('像素虚拟办公室', 'Pixel Virtual Office')">
    <!-- Top Studio Telemetry Strip -->
    <header class="po-header">
      <div class="po-header-left">
        <span class="po-live-pill" :data-live="isLive" :data-status="run.status">
          <Radio v-if="isLive" :size="12" class="po-pulse-icon" aria-hidden="true" />
          <CheckCircle2 v-else-if="run.status === 'completed'" :size="12" aria-hidden="true" />
          <AlertTriangle v-else :size="12" aria-hidden="true" />
          <span>{{ isLive ? 'LIVE' : run.status === 'completed' ? t('已出炉', 'DONE') : t('状态', 'STATUS') }}</span>
        </span>
        <span class="po-room-name mono">{{ studioTitle }}</span>
        <span v-if="presetBadge" class="po-preset-chip" :data-tone="presetBadge.tone">
          {{ presetBadge.short }}
        </span>
      </div>

      <div class="po-header-right mono">
        <span class="po-kpi">
          <Cpu :size="12" aria-hidden="true" />
          {{ completedCount }}/{{ run.tasks.length }}
        </span>
        <span v-if="totalTokensLabel" class="po-kpi">{{ totalTokensLabel }}</span>
        <span v-if="costLabel" class="po-kpi po-kpi--cost">{{ costLabel }}</span>
        <button
          v-if="verdict"
          type="button"
          class="po-verdict-jump interactive"
          @click="emit('openVerdict')"
        >
          <Flame :size="12" aria-hidden="true" />
          <span>{{ t('查看裁决卡', 'Verdict Card') }}</span>
        </button>
      </div>
    </header>

    <!-- Main Sanctuary Dark Pixel Studio Floor -->
    <div class="po-floor">
      <!-- Mission Wall Display -->
      <div class="po-wall-display">
        <div class="po-wall-top">
          <span class="po-wall-wave mono">{{ waveLabel }}</span>
          <span class="po-wall-pct mono">{{ progressPct }}%</span>
        </div>
        <div class="po-progress-track" aria-hidden="true">
          <div class="po-progress-fill" :style="{ width: `${progressPct}%` }"></div>
        </div>
      </div>

      <!-- Wave 1: Specialist Pixel Desks -->
      <div class="po-desks-grid" :data-count="deskSeats.length">
        <button
          v-for="seat in deskSeats"
          :key="seat.task.id"
          type="button"
          class="po-desk-card"
          :data-tone="seat.tone"
          :data-current="seat.sessionId && seat.sessionId === currentSession"
          @click="emit('task', seat.task.id)"
        >
          <!-- Live Speech Bubble -->
          <div class="po-bubble" :data-tone="seat.tone">
            <span v-if="seat.tone === 'approval'" class="po-bubble-icon">
              <ShieldAlert :size="12" aria-hidden="true" />
            </span>
            <span v-else-if="seat.tone === 'running'" class="po-bubble-icon">
              <Terminal :size="11" aria-hidden="true" />
            </span>
            <span class="po-bubble-text">{{ seat.bubble }}</span>
            <span v-if="seat.score !== null" class="po-score-pill mono">{{ seat.score.toFixed(1) }}</span>
          </div>

          <!-- Pixel Workstation Stage (Avatar + Glowing Pixel Desk + Dual Monitors) -->
          <div class="po-station">
            <div class="po-avatar-wrap" :data-tone="seat.tone">
              <AgentPortrait
                :slot="seat.slot"
                :employee-id="seat.avatarSeed"
                :size="54"
                :state="seat.state"
              />
              <span class="po-status-led" :data-tone="seat.tone"></span>
            </div>

            <div class="po-desk-prop" aria-hidden="true">
              <div class="po-monitor" :data-tone="seat.tone">
                <span class="po-code-line po-code-line--1"></span>
                <span class="po-code-line po-code-line--2"></span>
                <span class="po-code-line po-code-line--3"></span>
              </div>
              <div class="po-desk-top">
                <span class="po-keyboard"></span>
                <span class="po-mug"></span>
              </div>
            </div>
          </div>

          <!-- Nameplate -->
          <div class="po-nameplate">
            <div class="po-name-row">
              <strong class="po-name">{{ seat.name }}</strong>
              <ArrowUpRight :size="13" class="po-open-icon" aria-hidden="true" />
            </div>
            <div class="po-meta-row">
              <span class="po-role">{{ seat.role }}</span>
              <span v-if="seat.model" class="po-model mono">{{ seat.model }}</span>
            </div>
          </div>
        </button>
      </div>

      <!-- Energy Conduit into Roundtable -->
      <div v-if="leadSeat" class="po-conduit" :data-active="leadSeat.tone === 'running' || leadSeat.tone === 'completed'" aria-hidden="true">
        <span class="po-conduit-line"></span>
        <span class="po-conduit-node mono">
          <Sparkles :size="11" />
          {{ t('作用域精简交接 → 终审圆桌', 'SCOPED HANDOFF → ROUNDTABLE') }}
        </span>
        <span class="po-conduit-line"></span>
      </div>

      <!-- Wave 2: Central War-Room Roundtable (Lead Judge / Showrunner / Synthesizer) -->
      <div v-if="leadSeat" class="po-roundtable-wrap">
        <button
          type="button"
          class="po-roundtable-card"
          :data-tone="leadSeat.tone"
          @click="verdict ? emit('openVerdict') : emit('task', leadSeat.task.id)"
        >
          <div class="po-roundtable-left">
            <div class="po-avatar-wrap po-avatar-wrap--lead" :data-tone="leadSeat.tone">
              <AgentPortrait
                :slot="leadSeat.slot"
                :employee-id="leadSeat.avatarSeed"
                :size="58"
                :state="leadSeat.state"
              />
              <span class="po-status-led" :data-tone="leadSeat.tone"></span>
            </div>
          </div>

          <div class="po-roundtable-body">
            <div class="po-roundtable-head">
              <span class="po-roundtable-tag mono">{{ leadSeat.role }}</span>
              <strong class="po-roundtable-name">{{ leadSeat.name }}</strong>
              <span v-if="leadSeat.score !== null" class="po-score-pill po-score-pill--lg mono">
                {{ leadSeat.score.toFixed(1) }} / 10
              </span>
            </div>
            <p class="po-roundtable-bubble">{{ leadSeat.bubble }}</p>
            <div class="po-roundtable-foot">
              <span class="po-holo-table" aria-hidden="true">
                <span class="po-holo-dot"></span>
                <span class="po-holo-bar"></span>
                <span class="po-holo-bar po-holo-bar--short"></span>
              </span>
              <span class="po-roundtable-cta">
                {{
                  verdict
                    ? t('打开毒舌裁决卡 & 一键开干', 'Open Verdict Card & Ship')
                    : t('点击查看终审详情', 'Inspect Judge Seat')
                }}
                <ArrowUpRight :size="13" aria-hidden="true" />
              </span>
            </div>
          </div>
        </button>
      </div>
    </div>

    <!-- Bottom Live Office Feed -->
    <footer class="po-footer">
      <span class="po-footer-hint">
        {{ t('点击任意像素角色查看实时推理过程与证据', 'Click any pixel specialist to inspect live tools & evidence') }}
      </span>
      <div class="po-legend mono">
        <span class="po-legend-item"><i class="po-dot po-dot--run"></i>{{ t('执行中', 'Active') }}</span>
        <span class="po-legend-item"><i class="po-dot po-dot--done"></i>{{ t('已交付', 'Done') }}</span>
        <span class="po-legend-item"><i class="po-dot po-dot--wait"></i>{{ t('待审批', 'Approval') }}</span>
      </div>
    </footer>
  </section>
</template>

<style scoped>
/* Sanctuary Dark Palette: #0A0F15 base, #38BDF8 tech blue, #34D399 emerald, #F59E0B amber (ZERO purple) */
.po-shell {
  border-radius: 14px;
  border: 1px solid rgba(56, 189, 248, 0.22);
  background: #0a0f15;
  color: #e2e8f0;
  overflow: hidden;
  box-shadow: 0 16px 38px rgba(2, 6, 12, 0.45), inset 0 1px 0 rgba(56, 189, 248, 0.12);
}

.po-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 14px;
  background: linear-gradient(180deg, #101823 0%, #0c121b 100%);
  border-bottom: 1px solid rgba(148, 163, 184, 0.14);
}

.po-header-left,
.po-header-right {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.po-live-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  background: rgba(148, 163, 184, 0.14);
  color: #94a3b8;
  border: 1px solid rgba(148, 163, 184, 0.24);
}

.po-live-pill[data-live='true'] {
  background: rgba(56, 189, 248, 0.14);
  color: #38bdf8;
  border-color: rgba(56, 189, 248, 0.4);
}

.po-live-pill[data-status='completed'] {
  background: rgba(52, 211, 153, 0.14);
  color: #34d399;
  border-color: rgba(52, 211, 153, 0.36);
}

.po-pulse-icon {
  animation: po-pulse 1.5s ease-in-out infinite;
}

.po-room-name {
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: #cbd5e1;
}

.po-preset-chip {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
}

.po-preset-chip[data-tone='amber'] {
  background: rgba(245, 158, 11, 0.16);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.36);
}

.po-preset-chip[data-tone='emerald'] {
  background: rgba(52, 211, 153, 0.15);
  color: #34d399;
  border: 1px solid rgba(52, 211, 153, 0.34);
}

.po-preset-chip[data-tone='sky'] {
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.34);
}

.po-kpi {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  color: #94a3b8;
  padding: 2px 7px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.14);
}

.po-kpi--cost {
  color: #34d399;
  border-color: rgba(52, 211, 153, 0.25);
}

.po-verdict-jump {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 25px;
  padding: 0 10px;
  border-radius: 7px;
  border: 1px solid rgba(245, 158, 11, 0.55);
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.22), rgba(245, 158, 11, 0.1));
  color: #fcd34d;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}

.po-verdict-jump:hover {
  background: rgba(245, 158, 11, 0.3);
}

.po-floor {
  position: relative;
  padding: 16px;
  background-color: #0a0f15;
  background-image:
    radial-gradient(circle at 50% 0%, rgba(56, 189, 248, 0.1), transparent 55%),
    linear-gradient(rgba(56, 189, 248, 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(56, 189, 248, 0.05) 1px, transparent 1px);
  background-size: 100% 100%, 24px 24px, 24px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.po-wall-display {
  padding: 9px 12px;
  border-radius: 10px;
  background: rgba(16, 24, 35, 0.88);
  border: 1px solid rgba(56, 189, 248, 0.18);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.po-wall-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
}

.po-wall-wave {
  color: #38bdf8;
  font-weight: 600;
  letter-spacing: 0.03em;
}

.po-wall-pct {
  color: #34d399;
  font-weight: 700;
}

.po-progress-track {
  height: 5px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.15);
  overflow: hidden;
}

.po-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #38bdf8 0%, #34d399 100%);
  transition: width 320ms ease;
}

.po-desks-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}

.po-desk-card {
  position: relative;
  text-align: left;
  font: inherit;
  color: inherit;
  cursor: pointer;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: linear-gradient(180deg, rgba(19, 28, 39, 0.94) 0%, rgba(13, 19, 28, 0.98) 100%);
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: transform 150ms ease, border-color 150ms ease, box-shadow 150ms ease;
}

.po-desk-card:hover {
  transform: translateY(-2px);
  border-color: rgba(56, 189, 248, 0.55);
  box-shadow: 0 10px 24px rgba(2, 6, 12, 0.45);
}

.po-desk-card[data-tone='running'] {
  border-color: rgba(56, 189, 248, 0.55);
  box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.16), 0 8px 24px rgba(56, 189, 248, 0.12);
}

.po-desk-card[data-tone='completed'] {
  border-color: rgba(52, 211, 153, 0.36);
}

.po-desk-card[data-tone='approval'] {
  border-color: rgba(245, 158, 11, 0.65);
  box-shadow: 0 0 0 1px rgba(245, 158, 11, 0.2);
}

.po-desk-card[data-tone='failed'] {
  border-color: rgba(248, 113, 113, 0.55);
}

.po-bubble {
  position: relative;
  min-height: 44px;
  padding: 7px 9px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(10, 15, 21, 0.92);
  font-size: 12px;
  line-height: 1.42;
  color: #cbd5e1;
  display: flex;
  align-items: flex-start;
  gap: 6px;
}

.po-bubble::after {
  content: '';
  position: absolute;
  left: 22px;
  bottom: -5px;
  width: 8px;
  height: 8px;
  background: #0a0f15;
  border-right: 1px solid rgba(148, 163, 184, 0.22);
  border-bottom: 1px solid rgba(148, 163, 184, 0.22);
  transform: rotate(45deg);
}

.po-bubble[data-tone='running'] {
  border-color: rgba(56, 189, 248, 0.42);
  color: #e0f2fe;
}

.po-bubble[data-tone='running']::after {
  border-color: rgba(56, 189, 248, 0.42);
}

.po-bubble[data-tone='completed'] {
  border-color: rgba(52, 211, 153, 0.32);
  color: #ecfdf5;
}

.po-bubble[data-tone='approval'] {
  border-color: rgba(245, 158, 11, 0.55);
  background: rgba(245, 158, 11, 0.12);
  color: #fde68a;
}

.po-bubble[data-tone='failed'] {
  border-color: rgba(248, 113, 113, 0.5);
  color: #fecaca;
}

.po-bubble-icon {
  margin-top: 2px;
  flex-shrink: 0;
  color: inherit;
}

.po-bubble-text {
  flex: 1;
  min-width: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.po-score-pill {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 700;
  background: rgba(245, 158, 11, 0.18);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.38);
}

.po-score-pill--lg {
  font-size: 12px;
  padding: 2px 8px;
}

.po-station {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 4px 2px;
}

.po-avatar-wrap {
  position: relative;
  width: 60px;
  height: 60px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: #0d1520;
  border: 1px solid rgba(148, 163, 184, 0.22);
  flex-shrink: 0;
}

.po-avatar-wrap[data-tone='running'] {
  border-color: rgba(56, 189, 248, 0.65);
  box-shadow: 0 0 18px rgba(56, 189, 248, 0.22);
}

.po-avatar-wrap[data-tone='completed'] {
  border-color: rgba(52, 211, 153, 0.55);
}

.po-avatar-wrap[data-tone='approval'] {
  border-color: rgba(245, 158, 11, 0.72);
}

.po-avatar-wrap--lead {
  width: 66px;
  height: 66px;
}

.po-status-led {
  position: absolute;
  right: -3px;
  top: -3px;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  border: 2px solid #0a0f15;
  background: #64748b;
}

.po-status-led[data-tone='running'] {
  background: #38bdf8;
  box-shadow: 0 0 10px #38bdf8;
  animation: po-pulse 1.2s ease-in-out infinite;
}

.po-status-led[data-tone='completed'] {
  background: #34d399;
}

.po-status-led[data-tone='approval'] {
  background: #f59e0b;
  box-shadow: 0 0 10px #f59e0b;
}

.po-status-led[data-tone='failed'] {
  background: #f87171;
}

.po-desk-prop {
  flex: 1;
  min-width: 84px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
}

.po-monitor {
  width: 100%;
  max-width: 120px;
  height: 36px;
  padding: 6px 7px;
  border-radius: 6px;
  background: #080d14;
  border: 2px solid #1e293b;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
}

.po-monitor[data-tone='running'] {
  border-color: rgba(56, 189, 248, 0.55);
  box-shadow: 0 0 14px rgba(56, 189, 248, 0.16);
}

.po-monitor[data-tone='completed'] {
  border-color: rgba(52, 211, 153, 0.48);
}

.po-monitor[data-tone='approval'] {
  border-color: rgba(245, 158, 11, 0.62);
}

.po-code-line {
  display: block;
  height: 3px;
  border-radius: 2px;
  background: rgba(148, 163, 184, 0.25);
}

.po-code-line--1 {
  width: 78%;
}

.po-code-line--2 {
  width: 55%;
}

.po-code-line--3 {
  width: 68%;
}

.po-monitor[data-tone='running'] .po-code-line--1 {
  background: #38bdf8;
  animation: po-scan 1.1s ease-in-out infinite;
}

.po-monitor[data-tone='running'] .po-code-line--2 {
  background: #34d399;
  animation: po-scan 1.4s ease-in-out infinite 0.2s;
}

.po-monitor[data-tone='running'] .po-code-line--3 {
  background: rgba(56, 189, 248, 0.7);
  animation: po-scan 1.2s ease-in-out infinite 0.4s;
}

.po-monitor[data-tone='completed'] .po-code-line {
  background: rgba(52, 211, 153, 0.75);
}

.po-monitor[data-tone='approval'] .po-code-line {
  background: rgba(245, 158, 11, 0.8);
}

.po-desk-top {
  width: 100%;
  max-width: 132px;
  height: 10px;
  border-radius: 3px;
  background: #1a2433;
  border-top: 2px solid #2b3a4f;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8px;
}

.po-keyboard {
  width: 44px;
  height: 3px;
  border-radius: 1px;
  background: #475569;
}

.po-mug {
  width: 8px;
  height: 6px;
  border-radius: 2px;
  background: #f59e0b;
}

.po-nameplate {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-top: 6px;
  border-top: 1px dashed rgba(148, 163, 184, 0.16);
}

.po-name-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.po-name {
  font-size: 13px;
  font-weight: 620;
  color: #f8fafc;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.po-open-icon {
  color: #64748b;
  flex-shrink: 0;
}

.po-desk-card:hover .po-open-icon {
  color: #38bdf8;
}

.po-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11px;
  color: #94a3b8;
}

.po-role {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.po-model {
  font-size: 10.5px;
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 110px;
}

.po-conduit {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #64748b;
  font-size: 10.5px;
}

.po-conduit[data-active='true'] {
  color: #38bdf8;
}

.po-conduit-line {
  flex: 1;
  height: 1px;
  border-top: 1px dashed rgba(148, 163, 184, 0.25);
}

.po-conduit[data-active='true'] .po-conduit-line {
  border-top-color: rgba(56, 189, 248, 0.5);
}

.po-conduit-node {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(16, 24, 35, 0.9);
  border: 1px solid rgba(56, 189, 248, 0.25);
}

.po-roundtable-card {
  width: 100%;
  text-align: left;
  font: inherit;
  color: inherit;
  cursor: pointer;
  padding: 14px 16px;
  border-radius: 14px;
  border: 1px solid rgba(56, 189, 248, 0.26);
  background: linear-gradient(135deg, rgba(16, 26, 39, 0.98) 0%, rgba(11, 18, 28, 0.98) 100%);
  display: flex;
  align-items: center;
  gap: 14px;
  transition: border-color 150ms ease, transform 150ms ease;
}

.po-roundtable-card:hover {
  transform: translateY(-1px);
  border-color: rgba(56, 189, 248, 0.6);
}

.po-roundtable-card[data-tone='completed'] {
  border-color: rgba(52, 211, 153, 0.48);
  box-shadow: 0 0 24px rgba(52, 211, 153, 0.1);
}

.po-roundtable-card[data-tone='running'] {
  border-color: rgba(56, 189, 248, 0.65);
  box-shadow: 0 0 24px rgba(56, 189, 248, 0.14);
}

.po-roundtable-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.po-roundtable-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.po-roundtable-tag {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  padding: 2px 7px;
  border-radius: 5px;
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
}

.po-roundtable-name {
  font-size: 14px;
  font-weight: 650;
  color: #f8fafc;
}

.po-roundtable-bubble {
  margin: 0;
  font-size: 12.5px;
  color: #cbd5e1;
  line-height: 1.45;
}

.po-roundtable-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 2px;
}

.po-holo-table {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.po-holo-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #34d399;
}

.po-holo-bar {
  width: 56px;
  height: 4px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.35);
}

.po-holo-bar--short {
  width: 28px;
  background: rgba(52, 211, 153, 0.45);
}

.po-roundtable-cta {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 600;
  color: #38bdf8;
}

.po-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 14px;
  background: #0c121b;
  border-top: 1px solid rgba(148, 163, 184, 0.12);
  font-size: 11px;
  color: #64748b;
}

.po-legend {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.po-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.po-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  display: inline-block;
}

.po-dot--run {
  background: #38bdf8;
}

.po-dot--done {
  background: #34d399;
}

.po-dot--wait {
  background: #f59e0b;
}

@keyframes po-pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.42;
  }
}

@keyframes po-scan {
  0%,
  100% {
    opacity: 0.95;
    transform: scaleX(1);
    transform-origin: left;
  }
  50% {
    opacity: 0.45;
    transform: scaleX(0.68);
    transform-origin: left;
  }
}

@media (prefers-reduced-motion: reduce) {
  .po-pulse-icon,
  .po-status-led,
  .po-code-line {
    animation: none;
  }
}
</style>
