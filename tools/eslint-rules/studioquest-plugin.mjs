// Local ESLint plugin for StudioQuest rules that no published rule expresses.
// Loaded by eslint.config.mjs as the "studioquest" plugin. It adds no dependency.

const IMPLICIT_RECEIVERS = new Set(['ImplicitReceiver', 'ThisReceiver']);

function isInsideOutputHandler(node) {
  for (
    let current = node.parent;
    current !== undefined && current !== null;
    current = current.parent
  ) {
    if (current.constructor?.name === 'BoundEvent') return true;
  }
  return false;
}

/**
 * ENG-NG-030: templates contain no function calls other than signal reads.
 *
 * A signal read is a call without arguments on a member of the component: `name()`.
 * Calls with arguments (`format(value)`), calls on other objects (`service.load()`) and
 * chained calls are rejected. Output handlers (`(click)="save()"`) are allowed.
 * Derived values belong in `computed()` in the component.
 *
 * The rule cannot tell a signal from a zero-argument method. Methods that compute values are
 * caught in code review (ENG-NG-024).
 */
const templateSignalReadsOnly = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Templates call only signals (zero-argument reads of component members).',
    },
    schema: [],
    messages: {
      onlySignalReads:
        'Templates may call only signal reads such as value(). Use computed() in the component for derived values.',
    },
  },
  create(context) {
    return {
      Call(node) {
        if (isInsideOutputHandler(node)) return;
        const receiver = node.receiver;
        const isMemberOfComponent =
          receiver?.constructor?.name === 'PropertyRead' &&
          IMPLICIT_RECEIVERS.has(receiver.receiver?.constructor?.name ?? '');
        if (isMemberOfComponent && node.args.length === 0) return;
        const { start, end } = node.sourceSpan;
        context.report({
          loc: {
            start: context.sourceCode.getLocFromIndex(start),
            end: context.sourceCode.getLocFromIndex(end),
          },
          messageId: 'onlySignalReads',
        });
      },
    };
  },
};

export default {
  meta: { name: 'studioquest', version: '1.0.0' },
  rules: { 'template-signal-reads-only': templateSignalReadsOnly },
};
