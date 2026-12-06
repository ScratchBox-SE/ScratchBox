<script setup lang="ts">
import md, { renderRichMarkdown } from "~/utils/markdown";

const props = defineProps<{ markdown: string; rich?: boolean }>();

const renderedMarkdown = computed(() =>
  props.rich ? renderRichMarkdown(props.markdown) : md.render(props.markdown)
);
</script>
<template>
  <div
    class="mdtext"
    :class="{ rich: props.rich }"
    v-html="renderedMarkdown"
  ></div>
</template>
<style>
*:not(pre) > code,
pre {
  background: var(--color-secondary-background);
  padding: 0.25rem;
  border-radius: 0.25rem;

  &,
  & * {
    font-family: monospace;
  }
}

blockquote {
  border-left: 0.33rem solid var(--color-blockquote);
  padding-left: 0.5rem;
}

hr {
  margin: 1rem 0;
  border: 1px solid var(--color-text);
  border-radius: 1px;
}

.mdtext {
  word-wrap: break-word;
  white-space: pre-line;

  &.rich {
    white-space: normal;

    & > * + * {
      margin-top: 0.75rem;
    }

    & ul,
    & ol {
      padding-left: 1.5rem;
    }

    & th,
    & td {
      border: 1px solid var(--color-blockquote);
      padding: 0.25rem 0.5rem;
    }
  }
}
</style>
