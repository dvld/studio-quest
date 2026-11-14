import { ConsoleLogger } from './console-logger';
import { CryptoIdGenerator } from './crypto-id-generator';

describe('ENG-ARC-005: browser adapters for shared-kernel ports', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('ConsoleLogger writes each level to the matching console method with a prefix', () => {
    const spies = {
      debug: vi.spyOn(console, 'debug').mockImplementation(() => undefined),
      info: vi.spyOn(console, 'info').mockImplementation(() => undefined),
      warn: vi.spyOn(console, 'warn').mockImplementation(() => undefined),
      error: vi.spyOn(console, 'error').mockImplementation(() => undefined),
    };
    const logger = new ConsoleLogger();
    logger.log('debug', 'a');
    logger.log('info', 'b', { count: 1 });
    logger.log('warn', 'c');
    logger.log('error', 'd', { reference: 'x' });
    expect(spies.debug).toHaveBeenCalledWith('[studioquest] a');
    expect(spies.info).toHaveBeenCalledWith('[studioquest] b', { count: 1 });
    expect(spies.warn).toHaveBeenCalledWith('[studioquest] c');
    expect(spies.error).toHaveBeenCalledWith('[studioquest] d', { reference: 'x' });
  });

  it('CryptoIdGenerator returns unique identifiers', () => {
    const generator = new CryptoIdGenerator();
    const first = generator.next();
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(generator.next()).not.toBe(first);
  });
});
