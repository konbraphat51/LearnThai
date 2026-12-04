<template>
  <div class="host" :data-step-type="typeLabel">
    <HvptStep v-if="step.type === 'hvpt'" :key="keyOf" :trial="step.trial" :runner="runner" @done="$emit('done')" />
    <CardListenStep v-else-if="step.type === 'card' && step.task.direction === 'listen'" :key="`${keyOf}-l`" :task="step.task" :runner="runner" @done="$emit('done')" />
    <CardReadStep v-else-if="step.type === 'card' && step.task.direction === 'read'" :key="`${keyOf}-r`" :task="step.task" :runner="runner" @done="$emit('done')" />
    <CardSpeakStep v-else-if="step.type === 'card' && step.task.direction === 'speak'" :key="`${keyOf}-s`" :task="step.task" :runner="runner" @done="$emit('done')" />
    <CardChunkStep v-else-if="step.type === 'card' && step.task.direction === 'chunk'" :key="`${keyOf}-c`" :task="step.task" :runner="runner" @done="$emit('done')" />
    <IntroLexemeStep v-else-if="step.type === 'intro-lexeme'" :key="`${keyOf}-il`" :step="step" :runner="runner" @done="$emit('done')" />
    <IntroLetterStep v-else-if="step.type === 'intro-letter'" :key="`${keyOf}-it`" :step="step" :runner="runner" @done="$emit('done')" />
    <IntroRuleStep v-else-if="step.type === 'intro-rule'" :key="`${keyOf}-ir`" :step="step" :runner="runner" @done="$emit('done')" />
    <RuleStep v-else-if="step.type === 'rule'" :key="`${keyOf}-ru`" :exercise="step.exercise" :runner="runner" @done="$emit('done')" />
    <ReaderStep v-else-if="step.type === 'reader'" :key="`${keyOf}-rd`" :step="step" :runner="runner" @done="$emit('done')" />
    <RecordStep v-else-if="step.type === 'record'" :key="`${keyOf}-rc`" :step="step" :runner="runner" @done="$emit('done')" />
  </div>
</template>

<script lang="ts">
// Dispatches a session step to its component; the key forces a fresh component per step.
import { defineComponent, type PropType } from 'vue';
import type { SessionStep } from '@learnthai/core';
import type { SessionRunner } from '../../Services/SessionRunner.ts';
import CardChunkStep from './CardChunkStep.vue';
import CardListenStep from './CardListenStep.vue';
import CardReadStep from './CardReadStep.vue';
import CardSpeakStep from './CardSpeakStep.vue';
import HvptStep from './HvptStep.vue';
import IntroLetterStep from './IntroLetterStep.vue';
import IntroLexemeStep from './IntroLexemeStep.vue';
import IntroRuleStep from './IntroRuleStep.vue';
import ReaderStep from './ReaderStep.vue';
import RecordStep from './RecordStep.vue';
import RuleStep from './RuleStep.vue';

export default defineComponent({
  name: 'StepHost',
  components: { CardChunkStep, CardListenStep, CardReadStep, CardSpeakStep, HvptStep, IntroLetterStep, IntroLexemeStep, IntroRuleStep, ReaderStep, RecordStep, RuleStep },
  props: {
    /** Step to render. */
    step: { type: Object as PropType<SessionStep>, required: true },
    /** Position used as a render key. */
    position: { type: Number, required: true },
    /** Session runner. */
    runner: { type: Object as PropType<SessionRunner>, required: true },
  },
  emits: ['done'],
  computed: {
    keyOf(): string {
      return `step-${this.position}`;
    },
    typeLabel(): string {
      return this.step.type === 'card' ? `card-${this.step.task.direction}` : this.step.type;
    },
  },
});
</script>
