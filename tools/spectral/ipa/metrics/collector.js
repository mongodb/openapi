// @ts-check
import * as fs from 'node:fs';

export const EntryType = Object.freeze({
  EXCEPTION: 'exceptions',
  VIOLATION: 'violations',
  ADOPTION: 'adoptions',
});

/** @typedef {typeof TraceEntryType[keyof typeof TraceEntryType]} TraceEntry */

// Recorded only when IPA_TRACE=1, for tooling such as scripts/ipa-snapshot.js; the metrics pipeline never sees them.
// Only rules built with defineRule record ENTERED, SKIPPED and INTERNAL_ERROR.
export const TraceEntryType = Object.freeze({
  // The rule function was called for the component
  ENTERED: 'entered',
  // A condition in the rule's appliesTo did not hold, so the rule did not apply ({ conditionId, failedAt })
  SKIPPED: 'skipped',
  // The rule's check threw ({ error, collected }: whether the error was also collected as an outcome)
  INTERNAL_ERROR: 'internalErrors',
});

class Collector {
  static instance = null;

  static getInstance() {
    if (!this.instance) {
      this.instance = new Collector();
    }
    return this.instance;
  }

  constructor() {
    if (Collector.instance) {
      throw new Error('Use Collector.getInstance()');
    }

    this.entries = {
      [EntryType.VIOLATION]: [],
      [EntryType.ADOPTION]: [],
      [EntryType.EXCEPTION]: [],
    };

    this.tracing = process.env.IPA_TRACE === '1';
    if (this.tracing) {
      Object.values(TraceEntryType).forEach((type) => (this.entries[type] = []));
    }

    // IPA_COLLECTOR_FILE lets tooling (e.g. scripts/ipa-snapshot.js) direct the log to a private path
    this.fileName = process.env.IPA_COLLECTOR_FILE || 'ipa-collector-results-combined.log';

    process.on('exit', () => this.flushToFile());
    process.on('SIGINT', () => {
      this.flushToFile();
      process.exit();
    });
  }

  add(type, componentId, ruleName, exceptionReason = null) {
    if (componentId && ruleName && type) {
      if (!Object.values(EntryType).includes(type)) {
        throw new Error(`Invalid entry type: ${type}`);
      }

      componentId = componentId.join('.');
      const entry = { componentId, ruleName };

      if (type === EntryType.EXCEPTION && exceptionReason) {
        entry.exceptionReason = exceptionReason;
      }

      this.entries[type].push(entry);
    }
  }

  /**
   * Records a trace entry. Does nothing unless tracing is enabled (IPA_TRACE=1).
   *
   * @param {TraceEntry} type
   * @param {Array<string>} componentId the JSON path of the component
   * @param {string} ruleName
   * @param {Object} [details] extra properties for the entry
   */
  trace(type, componentId, ruleName, details = {}) {
    if (!this.tracing) {
      return;
    }
    if (!Object.values(TraceEntryType).includes(type)) {
      throw new Error(`Invalid trace entry type: ${type}`);
    }
    this.entries[type].push({ componentId: componentId.join('.'), ruleName, ...details });
  }

  flushToFile() {
    try {
      const data = JSON.stringify(this.entries, null, 2);
      fs.writeFileSync(this.fileName, data);
    } catch (error) {
      console.error('Error writing exceptions to file:', error);
    }
  }
}

const collector = Collector.getInstance();
export default collector;
