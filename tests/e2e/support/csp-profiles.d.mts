export type CspProfileName = 'P0' | 'P1' | 'P2' | 'P3';

export declare const CSP_PROFILES: Readonly<Record<CspProfileName, string>>;

export declare const CSP_PROFILE_NAMES: readonly CspProfileName[];

export declare const DEPLOY_PROFILE: CspProfileName;

export declare const SECURITY_HEADERS: Readonly<Record<string, string>>;

export declare const NO_CACHE_PATHS: readonly string[];

export declare function headersFor(profile: CspProfileName): Readonly<Record<string, string>>;
