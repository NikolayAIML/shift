<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  Check,
  Copy,
  Download,
  FileText,
  Flame,
  Rocket,
  Sparkles,
} from '@lucide/vue';
import EmployeePortrait from './EmployeePortrait.vue';
import type { TeamRun } from '@/types/protocol';
import type { VerdictData } from '../../../src/shared/verdict';
import { renderVerdictCardPng } from '@/utils/verdict-export';
import { formatTokenCount } from '@/utils/format';
import { DREAM_TEAM_STARTERS, getPresetBadge, useI18n } from '@/i18n';

const props = defineProps<{
  run: TeamRun;
  verdict: VerdictData;
  busy?: boolean;
}>();

const emit = defineEmits<{
  ship: [payload: { prompt: string; preset: 'arena' | 'default' }];
  toast: [message: string, tone: 'neutral' | 'done' | 'fail'];
}>();

const { t } = useI18n();
const exporting = ref(false);
const copiedPng = ref(false);
const copiedMd = ref(false);

const presetBadge = computed(() => getPresetBadge(props.run.preset));

const shipActionLabel = computed(() => {
  if (props.verdict.shipLabel) return props.verdict.shipLabel;
  const starter = DREAM_TEAM_STARTERS.find((s) => s.preset === props.run.preset);
  if (starter) return t(starter.shipActionZh, starter.shipActionEn);
  return t('一键开工交付', 'Ship It Now');
});

const shipTargetPreset = computed<'arena' | 'default'>(() =>
  props.run.preset === 'roast-code' && props.run.workspacePath ? 'arena' : 'default',
);

const modelLabel = computed(() => {
  const first = props.run.tasks.find((task) => task.attempts.at(-1)?.reportedModel)?.attempts.at(-1)?.reportedModel;
  return first || props.run.workers[0]?.model || '';
});

const tokensLabel = computed(() => {
  const exec = props.run.execution;
  if (!exec?.reported) return '';
  const total = (exec.input ?? 0) + (exec.output ?? 0);
  const formatted = formatTokenCount(total);
  return formatted ? `${formatted} tok` : '';
});

const costLabel = computed(() => {
  const exec = props.run.execution;
  if (!exec?.priced) return '';
  return `$${exec.usd < 0.01 ? exec.usd.toFixed(4) : exec.usd.toFixed(3)}`;
});

async function buildBlob(): Promise<Blob> {
  return renderVerdictCardPng(props.verdict, {
    goal: props.run.goal,
    modelLabel: modelLabel.value,
    tokensLabel: tokensLabel.value,
    costLabel: costLabel.value,
    agentCount: props.run.workers.length,
  });
}

function triggerDownload(blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const tag = (props.run.preset || 'verdict').replace(/[^a-z0-9-]/gi, '');
  a.href = url;
  a.download = `shift-${tag}-verdict.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function handleDownloadPng(): Promise<void> {
  if (exporting.value) return;
  exporting.value = true;
  try {
    const blob = await buildBlob();
    triggerDownload(blob);
    emit('toast', t('已下载高清裁决战报图 PNG', 'Downloaded high-DPI Verdict Card PNG'), 'done');
  } catch (err) {
    emit(
      'toast',
      err instanceof Error ? err.message : t('导出图片失败', 'Failed to export PNG'),
      'fail',
    );
  } finally {
    exporting.value = false;
  }
}

async function handleCopyPng(): Promise<void> {
  if (exporting.value) return;
  exporting.value = true;
  try {
    const blob = await buildBlob();
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      copiedPng.value = true;
      setTimeout(() => {
        copiedPng.value = false;
      }, 2200);
      emit('toast', t('已复制高清战报图到剪贴板，可直接粘贴发圈/发帖', 'Copied Verdict PNG to clipboard — ready to paste & share'), 'done');
    } else {
      triggerDownload(blob);
      emit('toast', t('当前浏览器不支持复制图片，已为你直接下载 PNG', 'Clipboard image unavailable — downloaded PNG instead'), 'neutral');
    }
  } catch {
    try {
      const blob = await buildBlob();
      triggerDownload(blob);
      emit('toast', t('剪贴板受限，已为你直接下载高清 PNG', 'Clipboard blocked — downloaded PNG instead'), 'neutral');
    } catch (err) {
      emit('toast', err instanceof Error ? err.message : t('导出失败', 'Export failed'), 'fail');
    }
  } finally {
    exporting.value = false;
  }
}

async function handleCopyMarkdown(): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.verdict.cleanMarkdown);
    copiedMd.value = true;
    setTimeout(() => {
      copiedMd.value = false;
    }, 2000);
    emit('toast', t('已复制完整 Markdown 报告', 'Copied full Markdown report'), 'done');
  } catch {
    emit('toast', t('复制失败，请手动选中复制', 'Failed to copy text'), 'fail');
  }
}

function handleShipNow(): void {
  if (props.busy) return;
  emit('ship', {
    prompt: props.verdict.shipPrompt,
    preset: shipTargetPreset.value,
  });
}
</script>

<template>
  <article class="vc-card" :data-tone="verdict.tone" :aria-label="t('毒舌评审裁决卡', 'Roast & Verdict Card')">
    <!-- Top Accent Ribbon -->
    <div class="vc-ribbon" :data-tone="verdict.tone" aria-hidden="true"></div>

    <!-- Header -->
    <header class="vc-head">
      <div class="vc-head-left">
        <span class="vc-kicker mono">
          <Flame :size="13" aria-hidden="true" />
          SHIFT // VERDICT
        </span>
        <span v-if="presetBadge" class="vc-preset-pill" :data-tone="presetBadge.tone">
          {{ presetBadge.label }}
        </span>
      </div>
      <div class="vc-head-right mono">
        <span v-if="modelLabel" class="vc-meta-chip">{{ modelLabel }}</span>
        <span v-if="tokensLabel" class="vc-meta-chip">{{ tokensLabel }}</span>
        <span v-if="costLabel" class="vc-meta-chip vc-meta-chip--cost">{{ costLabel }}</span>
      </div>
    </header>

    <!-- Hero Verdict + Score -->
    <div class="vc-hero">
      <div class="vc-hero-copy">
        <span class="vc-stamp mono" :data-tone="verdict.tone">{{ verdict.verdict }}</span>
        <h3 class="vc-headline">{{ verdict.headline }}</h3>
        <p v-if="verdict.summary && verdict.summary !== verdict.headline" class="vc-summary">
          {{ verdict.summary }}
        </p>
      </div>
      <div class="vc-score-box" :data-tone="verdict.tone">
        <span class="vc-score-num mono">{{ verdict.score.toFixed(1) }}</span>
        <span class="vc-score-den mono">/ 10</span>
      </div>
    </div>

    <!-- Critics Grid -->
    <div v-if="verdict.critics.length" class="vc-critics">
      <div v-for="critic in verdict.critics" :key="critic.id" class="vc-critic">
        <div class="vc-critic-top">
          <EmployeePortrait :identity="critic.avatarSeed" />
          <div class="vc-critic-id">
            <strong>{{ critic.name }}</strong>
            <span class="mono">{{ critic.role }}</span>
          </div>
          <span v-if="critic.score !== null" class="vc-critic-score mono">
            {{ critic.score.toFixed(1) }}
          </span>
        </div>
        <p class="vc-critic-quote">“{{ critic.quote }}”</p>
      </div>
    </div>

    <!-- Top Findings -->
    <section v-if="verdict.findings.length" class="vc-findings">
      <h4 class="vc-findings-title mono">
        <Sparkles :size="13" aria-hidden="true" />
        {{ t('TOP FINDINGS · 优先行动清单', 'TOP FINDINGS · PRIORITY ACTIONS') }}
      </h4>
      <ol class="vc-findings-list">
        <li v-for="(item, idx) in verdict.findings" :key="idx">
          <span class="vc-finding-idx mono">{{ idx + 1 }}</span>
          <span>{{ item }}</span>
        </li>
      </ol>
    </section>

    <!-- Action Bar: 1-Click Roast -> Ship + Shareable PNG Export -->
    <footer class="vc-actions">
      <button
        type="button"
        class="vc-ship-btn interactive"
        :disabled="busy"
        @click="handleShipNow"
      >
        <Rocket :size="15" aria-hidden="true" />
        <span>{{ shipActionLabel }}</span>
      </button>

      <div class="vc-share-group">
        <button
          type="button"
          class="vc-ghost-btn interactive"
          :disabled="exporting"
          @click="handleCopyPng"
        >
          <Check v-if="copiedPng" :size="14" aria-hidden="true" />
          <Copy v-else :size="14" aria-hidden="true" />
          <span>{{ copiedPng ? t('已复制图片', 'PNG Copied') : t('复制战报图', 'Copy PNG') }}</span>
        </button>

        <button
          type="button"
          class="vc-ghost-btn interactive"
          :disabled="exporting"
          @click="handleDownloadPng"
        >
          <Download :size="14" aria-hidden="true" />
          <span>{{ t('下载 PNG', 'Save PNG') }}</span>
        </button>

        <button
          type="button"
          class="vc-ghost-btn interactive"
          @click="handleCopyMarkdown"
        >
          <Check v-if="copiedMd" :size="14" aria-hidden="true" />
          <FileText v-else :size="14" aria-hidden="true" />
          <span>{{ copiedMd ? t('已复制', 'Copied') : 'MD' }}</span>
        </button>
      </div>
    </footer>
  </article>
</template>

<style scoped>
/* Sanctuary Dark Scorecard: #0A0F15 base, #38BDF8 tech blue, #34D399 emerald, #F59E0B amber (ZERO purple) */
.vc-card {
  position: relative;
  border-radius: 14px;
  border: 1px solid rgba(56, 189, 248, 0.25);
  background: #0a0f15;
  color: #e2e8f0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  box-shadow: 0 18px 40px rgba(2, 6, 12, 0.45);
}

.vc-card[data-tone='pass'] {
  border-color: rgba(52, 211, 153, 0.42);
}

.vc-card[data-tone='warn'] {
  border-color: rgba(245, 158, 11, 0.45);
}

.vc-card[data-tone='fail'] {
  border-color: rgba(248, 113, 113, 0.45);
}

.vc-ribbon {
  position: absolute;
  inset: 0 0 auto 0;
  height: 3px;
  background: linear-gradient(90deg, #38bdf8, #f59e0b, #34d399);
}

.vc-ribbon[data-tone='pass'] {
  background: linear-gradient(90deg, #38bdf8, #34d399);
}

.vc-ribbon[data-tone='fail'] {
  background: linear-gradient(90deg, #f87171, #f59e0b);
}

.vc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.vc-head-left,
.vc-head-right {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.vc-kicker {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: #38bdf8;
}

.vc-preset-pill {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  background: rgba(56, 189, 248, 0.14);
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.32);
}

.vc-preset-pill[data-tone='amber'] {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border-color: rgba(245, 158, 11, 0.35);
}

.vc-preset-pill[data-tone='emerald'] {
  background: rgba(52, 211, 153, 0.15);
  color: #34d399;
  border-color: rgba(52, 211, 153, 0.35);
}

.vc-meta-chip {
  font-size: 11px;
  color: #94a3b8;
  padding: 2px 7px;
  border-radius: 6px;
  background: rgba(16, 24, 35, 0.9);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.vc-meta-chip--cost {
  color: #34d399;
  border-color: rgba(52, 211, 153, 0.3);
}

.vc-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 14px 16px;
  border-radius: 12px;
  background: linear-gradient(135deg, rgba(16, 24, 35, 0.96) 0%, rgba(12, 18, 28, 0.96) 100%);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.vc-hero-copy {
  flex: 1;
  min-width: 220px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.vc-stamp {
  align-self: flex-start;
  padding: 3px 10px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.vc-stamp[data-tone='pass'] {
  background: rgba(52, 211, 153, 0.16);
  color: #34d399;
  border: 1px solid rgba(52, 211, 153, 0.45);
}

.vc-stamp[data-tone='warn'] {
  background: rgba(245, 158, 11, 0.16);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.48);
}

.vc-stamp[data-tone='fail'] {
  background: rgba(248, 113, 113, 0.16);
  color: #f87171;
  border: 1px solid rgba(248, 113, 113, 0.48);
}

.vc-headline {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  line-height: 1.4;
  color: #f8fafc;
}

.vc-summary {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: #cbd5e1;
}

.vc-score-box {
  min-width: 92px;
  padding: 10px 14px;
  border-radius: 12px;
  background: #080d14;
  border: 1px solid rgba(56, 189, 248, 0.28);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
}

.vc-score-box[data-tone='pass'] {
  border-color: rgba(52, 211, 153, 0.48);
  color: #34d399;
}

.vc-score-box[data-tone='warn'] {
  border-color: rgba(245, 158, 11, 0.48);
  color: #fbbf24;
}

.vc-score-box[data-tone='fail'] {
  border-color: rgba(248, 113, 113, 0.48);
  color: #f87171;
}

.vc-score-num {
  font-size: 28px;
  font-weight: 800;
  line-height: 1.05;
}

.vc-score-den {
  font-size: 11px;
  color: #94a3b8;
}

.vc-critics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 10px;
}

.vc-critic {
  padding: 11px 12px;
  border-radius: 11px;
  background: #101823;
  border: 1px solid rgba(148, 163, 184, 0.16);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.vc-critic-top {
  display: flex;
  align-items: center;
  gap: 9px;
}

.vc-critic-top :deep(.employee-portrait) {
  width: 38px;
  height: 38px;
  border-radius: 8px;
  background: #0a0f15;
  border: 1px solid rgba(56, 189, 248, 0.25);
}

.vc-critic-top :deep(img) {
  width: 34px;
  height: 34px;
}

.vc-critic-id {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.vc-critic-id strong {
  font-size: 12.5px;
  color: #f8fafc;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vc-critic-id span {
  font-size: 10.5px;
  color: #38bdf8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vc-critic-score {
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 11.5px;
  font-weight: 700;
  background: rgba(245, 158, 11, 0.16);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.36);
}

.vc-critic-quote {
  margin: 0;
  padding-top: 7px;
  border-top: 1px dashed rgba(148, 163, 184, 0.16);
  font-size: 12.5px;
  line-height: 1.5;
  color: #cbd5e1;
}

.vc-findings {
  padding: 12px 14px;
  border-radius: 11px;
  background: rgba(13, 21, 32, 0.92);
  border: 1px solid rgba(52, 211, 153, 0.22);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.vc-findings-title {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 700;
  color: #34d399;
}

.vc-findings-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.vc-findings-list li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12.5px;
  line-height: 1.48;
  color: #e2e8f0;
}

.vc-finding-idx {
  width: 18px;
  height: 18px;
  border-radius: 5px;
  background: rgba(56, 189, 248, 0.16);
  color: #38bdf8;
  font-size: 11px;
  font-weight: 700;
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  margin-top: 1px;
}

.vc-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 4px;
}

.vc-ship-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  padding: 0 16px;
  border-radius: 9px;
  border: 1px solid rgba(52, 211, 153, 0.55);
  background: linear-gradient(135deg, #0284c7 0%, #059669 100%);
  color: #ffffff;
  font-size: 13px;
  font-weight: 650;
  cursor: pointer;
  box-shadow: 0 8px 20px rgba(2, 132, 199, 0.28);
  transition: transform 140ms ease, filter 140ms ease;
}

.vc-ship-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.08);
}

.vc-ship-btn:disabled {
  opacity: 0.6;
  cursor: wait;
}

.vc-share-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.vc-ghost-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 11px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(16, 24, 35, 0.9);
  color: #e2e8f0;
  font-size: 12px;
  font-weight: 550;
  cursor: pointer;
}

.vc-ghost-btn:hover:not(:disabled) {
  border-color: rgba(56, 189, 248, 0.55);
  color: #38bdf8;
}

.vc-ghost-btn:disabled {
  opacity: 0.6;
}
</style>
