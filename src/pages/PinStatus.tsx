import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Check,
  Loader2,
  Search,
  Volume2,
  X,
} from 'lucide-react';

import SwasthyaSewaGuide, { type SwasthyaSewaGuideHandle } from '@/components/SwasthyaSewaGuide';
import { useAppStore, type Language } from '@/store';

type MiddlewarePinPayload = {
  lookup?: {
    matched?: boolean;
    value?: string;
  };
  container?: {
    containerPin?: string;
  };
  outcome?: {
    code?: string;
    safeForUse?: boolean;
  };
};

type PinStatusCopy = {
  back: string;
  title: string;
  helper: string;
  codeHint: string;
  pinLabel: string;
  placeholder: string;
  check: string;
  listenAgain: string;
  safeTitle: string;
  safeSubtitle: string;
  unsafeTitle: string;
  unsafeSubtitle: string;
  notFound: string;
  unavailable: string;
  voiceIntro: string;
  voiceSafe: string;
  voiceUnsafe: string;
  voiceRetry: string;
};

const PIN_STATUS_COPY: Record<Language, PinStatusCopy> = {
  en: {
    back: 'Back',
    title: 'Check vial safety by code',
    helper: 'Enter the code printed at the bottom of the vial.',
    codeHint: 'Enter this bottom code',
    pinLabel: 'Vial code',
    placeholder: 'Enter code',
    check: 'Check',
    listenAgain: 'Listen again',
    safeTitle: 'Safe to use',
    safeSubtitle: 'This vial is safe to use.',
    unsafeTitle: 'Not safe to use',
    unsafeSubtitle: 'This vial is not safe to use.',
    notFound: 'Code not found. Please check the code and try again.',
    unavailable: 'Unable to verify this code right now. Please try again.',
    voiceIntro: 'Please enter the code printed at the bottom of this vial.',
    voiceSafe: 'This vial is safe to use.',
    voiceUnsafe: 'This vial is not safe to use.',
    voiceRetry: 'I could not verify this code. Please check the code at the bottom of the vial and try again.',
  },
  hi: {
    back: 'à¤µà¤¾à¤ªà¤¸',
    title: 'à¤•à¥‹à¤¡ à¤¸à¥‡ à¤µà¤¾à¤¯à¤² à¤•à¥€ à¤¸à¥à¤°à¤•à¥à¤·à¤¾ à¤œà¤¾à¤‚à¤šà¥‡à¤‚',
    helper: 'à¤µà¤¾à¤¯à¤² à¤•à¥‡ à¤¨à¥€à¤šà¥‡ à¤›à¤ªà¤¾ à¤¹à¥à¤† à¤•à¥‹à¤¡ à¤¦à¤°à¥à¤œ à¤•à¤°à¥‡à¤‚à¥¤',
    codeHint: 'à¤¨à¥€à¤šà¥‡ à¤µà¤¾à¤²à¤¾ à¤•à¥‹à¤¡ à¤¯à¤¹à¤¾à¤ à¤¡à¤¾à¤²à¥‡à¤‚',
    pinLabel: 'à¤µà¤¾à¤¯à¤² à¤•à¥‹à¤¡',
    placeholder: 'à¤•à¥‹à¤¡ à¤¦à¤°à¥à¤œ à¤•à¤°à¥‡à¤‚',
    check: 'à¤œà¤¾à¤‚à¤šà¥‡à¤‚',
    listenAgain: 'à¤«à¤¿à¤° à¤¸à¥à¤¨à¥‡à¤‚',
    safeTitle: 'à¤‰à¤ªà¤¯à¥‹à¤— à¤•à¥‡ à¤²à¤¿à¤ à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤',
    safeSubtitle: 'à¤¯à¤¹ à¤µà¤¾à¤¯à¤² à¤‰à¤ªà¤¯à¥‹à¤— à¤•à¥‡ à¤²à¤¿à¤ à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤ à¤¹à¥ˆà¥¤',
    unsafeTitle: 'à¤‰à¤ªà¤¯à¥‹à¤— à¤•à¥‡ à¤²à¤¿à¤ à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤ à¤¨à¤¹à¥€à¤‚',
    unsafeSubtitle: 'à¤¯à¤¹ à¤µà¤¾à¤¯à¤² à¤‰à¤ªà¤¯à¥‹à¤— à¤•à¥‡ à¤²à¤¿à¤ à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤ à¤¨à¤¹à¥€à¤‚ à¤¹à¥ˆà¥¤',
    notFound: 'à¤¯à¤¹ à¤•à¥‹à¤¡ à¤¨à¤¹à¥€à¤‚ à¤®à¤¿à¤²à¤¾à¥¤ à¤•à¥ƒà¤ªà¤¯à¤¾ à¤•à¥‹à¤¡ à¤«à¤¿à¤° à¤¸à¥‡ à¤œà¤¾à¤‚à¤šà¥‡à¤‚à¥¤',
    unavailable: 'à¤…à¤­à¥€ à¤‡à¤¸ à¤•à¥‹à¤¡ à¤•à¥€ à¤œà¤¾à¤‚à¤š à¤¨à¤¹à¥€à¤‚ à¤¹à¥‹ à¤ªà¤¾ à¤°à¤¹à¥€ à¤¹à¥ˆà¥¤ à¤•à¥ƒà¤ªà¤¯à¤¾ à¤«à¤¿à¤° à¤•à¥‹à¤¶à¤¿à¤¶ à¤•à¤°à¥‡à¤‚à¥¤',
    voiceIntro: 'à¤•à¥ƒà¤ªà¤¯à¤¾ à¤‡à¤¸ à¤µà¤¾à¤¯à¤² à¤•à¥‡ à¤¨à¥€à¤šà¥‡ à¤›à¤ªà¤¾ à¤¹à¥à¤† à¤•à¥‹à¤¡ à¤¦à¤°à¥à¤œ à¤•à¤°à¥‡à¤‚à¥¤',
    voiceSafe: 'à¤¯à¤¹ à¤µà¤¾à¤¯à¤² à¤‰à¤ªà¤¯à¥‹à¤— à¤•à¥‡ à¤²à¤¿à¤ à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤ à¤¹à¥ˆà¥¤',
    voiceUnsafe: 'à¤¯à¤¹ à¤µà¤¾à¤¯à¤² à¤‰à¤ªà¤¯à¥‹à¤— à¤•à¥‡ à¤²à¤¿à¤ à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤ à¤¨à¤¹à¥€à¤‚ à¤¹à¥ˆà¥¤',
    voiceRetry: 'à¤®à¥ˆà¤‚ à¤‡à¤¸ à¤•à¥‹à¤¡ à¤•à¥€ à¤ªà¥à¤·à¥à¤Ÿà¤¿ à¤¨à¤¹à¥€à¤‚ à¤•à¤° à¤ªà¤¾à¤ˆà¥¤ à¤•à¥ƒà¤ªà¤¯à¤¾ à¤¨à¥€à¤šà¥‡ à¤•à¤¾ à¤•à¥‹à¤¡ à¤«à¤¿à¤° à¤¸à¥‡ à¤¦à¥‡à¤–à¤•à¤° à¤¦à¤°à¥à¤œ à¤•à¤°à¥‡à¤‚à¥¤',
  },
  mr: {
    back: 'à¤®à¤¾à¤—à¥‡',
    title: 'à¤•à¥‹à¤¡à¤¨à¥‡ à¤µà¥à¤¹à¤¾à¤¯à¤² à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤ à¤†à¤¹à¥‡ à¤•à¤¾ à¤¤à¥‡ à¤¤à¤ªà¤¾à¤¸à¤¾',
    helper: 'à¤µà¥à¤¹à¤¾à¤¯à¤²à¤šà¥à¤¯à¤¾ à¤¤à¤³à¤¾à¤¶à¥€ à¤›à¤¾à¤ªà¤²à¥‡à¤²à¤¾ à¤•à¥‹à¤¡ à¤Ÿà¤¾à¤•à¤¾.',
    codeHint: 'à¤¹à¤¾ à¤¤à¤³à¤¾à¤šà¤¾ à¤•à¥‹à¤¡ à¤Ÿà¤¾à¤•à¤¾',
    pinLabel: 'à¤µà¥à¤¹à¤¾à¤¯à¤² à¤•à¥‹à¤¡',
    placeholder: 'à¤•à¥‹à¤¡ à¤Ÿà¤¾à¤•à¤¾',
    check: 'à¤¤à¤ªà¤¾à¤¸à¤¾',
    listenAgain: 'à¤ªà¥à¤¨à¥à¤¹à¤¾ à¤à¤•à¤¾',
    safeTitle: 'à¤µà¤¾à¤ªà¤°à¤¾à¤¸à¤¾à¤ à¥€ à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤',
    safeSubtitle: 'à¤¹à¥€ à¤µà¥à¤¹à¤¾à¤¯à¤² à¤µà¤¾à¤ªà¤°à¤£à¥à¤¯à¤¾à¤¸ à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤ à¤†à¤¹à¥‡.',
    unsafeTitle: 'à¤µà¤¾à¤ªà¤°à¤¾à¤¸à¤¾à¤ à¥€ à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤ à¤¨à¤¾à¤¹à¥€',
    unsafeSubtitle: 'à¤¹à¥€ à¤µà¥à¤¹à¤¾à¤¯à¤² à¤µà¤¾à¤ªà¤°à¤£à¥à¤¯à¤¾à¤¸ à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤ à¤¨à¤¾à¤¹à¥€.',
    notFound: 'à¤¹à¤¾ à¤•à¥‹à¤¡ à¤¸à¤¾à¤ªà¤¡à¤²à¤¾ à¤¨à¤¾à¤¹à¥€. à¤•à¥ƒà¤ªà¤¯à¤¾ à¤•à¥‹à¤¡ à¤ªà¥à¤¨à¥à¤¹à¤¾ à¤¤à¤ªà¤¾à¤¸à¤¾.',
    unavailable: 'à¤†à¤¤à¥à¤¤à¤¾ à¤¹à¤¾ à¤•à¥‹à¤¡ à¤¤à¤ªà¤¾à¤¸à¤¤à¤¾ à¤¯à¥‡à¤¤ à¤¨à¤¾à¤¹à¥€. à¤•à¥ƒà¤ªà¤¯à¤¾ à¤ªà¥à¤¨à¥à¤¹à¤¾ à¤ªà¥à¤°à¤¯à¤¤à¥à¤¨ à¤•à¤°à¤¾.',
    voiceIntro: 'à¤•à¥ƒà¤ªà¤¯à¤¾ à¤¯à¤¾ à¤µà¥à¤¹à¤¾à¤¯à¤²à¤šà¥à¤¯à¤¾ à¤¤à¤³à¤¾à¤¶à¥€ à¤›à¤¾à¤ªà¤²à¥‡à¤²à¤¾ à¤•à¥‹à¤¡ à¤Ÿà¤¾à¤•à¤¾.',
    voiceSafe: 'à¤¹à¥€ à¤µà¥à¤¹à¤¾à¤¯à¤² à¤µà¤¾à¤ªà¤°à¤£à¥à¤¯à¤¾à¤¸ à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤ à¤†à¤¹à¥‡.',
    voiceUnsafe: 'à¤¹à¥€ à¤µà¥à¤¹à¤¾à¤¯à¤² à¤µà¤¾à¤ªà¤°à¤£à¥à¤¯à¤¾à¤¸ à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤ à¤¨à¤¾à¤¹à¥€.',
    voiceRetry: 'à¤¹à¤¾ à¤•à¥‹à¤¡ à¤ªà¤¡à¤¤à¤¾à¤³à¤¤à¤¾ à¤†à¤²à¤¾ à¤¨à¤¾à¤¹à¥€. à¤•à¥ƒà¤ªà¤¯à¤¾ à¤¤à¤³à¤¾à¤¶à¥€ à¤…à¤¸à¤²à¥‡à¤²à¤¾ à¤•à¥‹à¤¡ à¤ªà¥à¤¨à¥à¤¹à¤¾ à¤ªà¤¾à¤¹à¥‚à¤¨ à¤Ÿà¤¾à¤•à¤¾.',
  },
  bn: {
    back: 'à¦«à¦¿à¦°à§à¦¨',
    title: 'à¦•à§‹à¦¡ à¦¦à¦¿à§Ÿà§‡ à¦­à¦¾à§Ÿà¦¾à¦²à§‡à¦° à¦¸à§à¦°à¦•à§à¦·à¦¾ à¦¦à§‡à¦–à§à¦¨',
    helper: 'à¦­à¦¾à§Ÿà¦¾à¦²à§‡à¦° à¦¨à¦¿à¦šà§‡ à¦²à§‡à¦–à¦¾ à¦•à§‹à¦¡à¦Ÿà¦¿ à¦²à¦¿à¦–à§à¦¨à¥¤',
    codeHint: 'à¦¨à¦¿à¦šà§‡à¦° à¦•à§‹à¦¡à¦Ÿà¦¿ à¦¦à¦¿à¦¨',
    pinLabel: 'à¦­à¦¾à§Ÿà¦¾à¦² à¦•à§‹à¦¡',
    placeholder: 'à¦•à§‹à¦¡ à¦²à¦¿à¦–à§à¦¨',
    check: 'à¦¦à§‡à¦–à§à¦¨',
    listenAgain: 'à¦†à¦¬à¦¾à¦° à¦¶à§à¦¨à§à¦¨',
    safeTitle: 'à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦°à§‡à¦° à¦œà¦¨à§à¦¯ à¦¨à¦¿à¦°à¦¾à¦ªà¦¦',
    safeSubtitle: 'à¦à¦‡ à¦­à¦¾à§Ÿà¦¾à¦² à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦° à¦•à¦°à¦¾ à¦¨à¦¿à¦°à¦¾à¦ªà¦¦à¥¤',
    unsafeTitle: 'à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦°à§‡à¦° à¦œà¦¨à§à¦¯ à¦¨à¦¿à¦°à¦¾à¦ªà¦¦ à¦¨à§Ÿ',
    unsafeSubtitle: 'à¦à¦‡ à¦­à¦¾à§Ÿà¦¾à¦² à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦° à¦•à¦°à¦¾ à¦¨à¦¿à¦°à¦¾à¦ªà¦¦ à¦¨à§Ÿà¥¤',
    notFound: 'à¦à¦‡ à¦•à§‹à¦¡à¦Ÿà¦¿ à¦ªà¦¾à¦“à§Ÿà¦¾ à¦¯à¦¾à§Ÿà¦¨à¦¿à¥¤ à¦†à¦¬à¦¾à¦° à¦¦à§‡à¦–à§‡ à¦²à¦¿à¦–à§à¦¨à¥¤',
    unavailable: 'à¦à¦–à¦¨ à¦à¦‡ à¦•à§‹à¦¡ à¦¯à¦¾à¦šà¦¾à¦‡ à¦•à¦°à¦¾ à¦¯à¦¾à¦šà§à¦›à§‡ à¦¨à¦¾à¥¤ à¦†à¦¬à¦¾à¦° à¦šà§‡à¦·à§à¦Ÿà¦¾ à¦•à¦°à§à¦¨à¥¤',
    voiceIntro: 'à¦…à¦¨à§à¦—à§à¦°à¦¹ à¦•à¦°à§‡ à¦à¦‡ à¦­à¦¾à§Ÿà¦¾à¦²à§‡à¦° à¦¨à¦¿à¦šà§‡ à¦²à§‡à¦–à¦¾ à¦•à§‹à¦¡à¦Ÿà¦¿ à¦²à¦¿à¦–à§à¦¨à¥¤',
    voiceSafe: 'à¦à¦‡ à¦­à¦¾à§Ÿà¦¾à¦² à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦° à¦•à¦°à¦¾ à¦¨à¦¿à¦°à¦¾à¦ªà¦¦à¥¤',
    voiceUnsafe: 'à¦à¦‡ à¦­à¦¾à§Ÿà¦¾à¦² à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦° à¦•à¦°à¦¾ à¦¨à¦¿à¦°à¦¾à¦ªà¦¦ à¦¨à§Ÿà¥¤',
    voiceRetry: 'à¦†à¦®à¦¿ à¦à¦‡ à¦•à§‹à¦¡ à¦¯à¦¾à¦šà¦¾à¦‡ à¦•à¦°à¦¤à§‡ à¦ªà¦¾à¦°à¦¿à¦¨à¦¿à¥¤ à¦…à¦¨à§à¦—à§à¦°à¦¹ à¦•à¦°à§‡ à¦¨à¦¿à¦šà§‡à¦° à¦•à§‹à¦¡à¦Ÿà¦¿ à¦†à¦¬à¦¾à¦° à¦¦à§‡à¦–à§‡ à¦²à¦¿à¦–à§à¦¨à¥¤',
  },
  te: {
    back: 'à°µà±†à°¨à°•à±à°•à°¿',
    title: 'à°•à±‹à°¡à±â€Œà°¤à±‹ à°µà±ˆà°¯à°²à± à°¸à±à°°à°•à±à°·à°¿à°¤à°®à°¾ à°šà±‚à°¡à°‚à°¡à°¿',
    helper: 'à°µà±ˆà°¯à°²à± à°•à°¿à°‚à°¦ à°‰à°¨à±à°¨ à°•à±‹à°¡à±â€Œà°¨à± à°¨à°®à±‹à°¦à± à°šà±‡à°¯à°‚à°¡à°¿.',
    codeHint: 'à°•à°¿à°‚à°¦ à°‰à°¨à±à°¨ à°•à±‹à°¡à±â€Œà°¨à± à°‡à°µà±à°µà°‚à°¡à°¿',
    pinLabel: 'à°µà±ˆà°¯à°²à± à°•à±‹à°¡à±',
    placeholder: 'à°•à±‹à°¡à± à°¨à°®à±‹à°¦à± à°šà±‡à°¯à°‚à°¡à°¿',
    check: 'à°šà±‚à°¡à°‚à°¡à°¿',
    listenAgain: 'à°®à°³à±à°²à±€ à°µà°¿à°¨à°‚à°¡à°¿',
    safeTitle: 'à°µà°¿à°¨à°¿à°¯à±‹à°—à°¾à°¨à°¿à°•à°¿ à°¸à±à°°à°•à±à°·à°¿à°¤à°‚',
    safeSubtitle: 'à°ˆ à°µà±ˆà°¯à°²à± à°µà°¿à°¨à°¿à°¯à±‹à°—à°¾à°¨à°¿à°•à°¿ à°¸à±à°°à°•à±à°·à°¿à°¤à°‚.',
    unsafeTitle: 'à°µà°¿à°¨à°¿à°¯à±‹à°—à°¾à°¨à°¿à°•à°¿ à°¸à±à°°à°•à±à°·à°¿à°¤à°‚ à°•à°¾à°¦à±',
    unsafeSubtitle: 'à°ˆ à°µà±ˆà°¯à°²à± à°µà°¿à°¨à°¿à°¯à±‹à°—à°¾à°¨à°¿à°•à°¿ à°¸à±à°°à°•à±à°·à°¿à°¤à°‚ à°•à°¾à°¦à±.',
    notFound: 'à°ˆ à°•à±‹à°¡à± à°•à°¨à°¬à°¡à°²à±‡à°¦à±. à°¦à°¯à°šà±‡à°¸à°¿ à°•à±‹à°¡à±â€Œà°¨à± à°®à°³à±à°²à±€ à°šà±‚à°¸à°¿ à°¨à°®à±‹à°¦à± à°šà±‡à°¯à°‚à°¡à°¿.',
    unavailable: 'à°ªà±à°°à°¸à±à°¤à±à°¤à°‚ à°ˆ à°•à±‹à°¡à±â€Œà°¨à± à°ªà°°à°¿à°¶à±€à°²à°¿à°‚à°šà°²à±‡à°•à°ªà±‹à°¤à±à°¨à±à°¨à°¾à°‚. à°®à°³à±à°²à±€ à°ªà±à°°à°¯à°¤à±à°¨à°¿à°‚à°šà°‚à°¡à°¿.',
    voiceIntro: 'à°¦à°¯à°šà±‡à°¸à°¿ à°ˆ à°µà±ˆà°¯à°²à± à°•à°¿à°‚à°¦ à°‰à°¨à±à°¨ à°•à±‹à°¡à±â€Œà°¨à± à°¨à°®à±‹à°¦à± à°šà±‡à°¯à°‚à°¡à°¿.',
    voiceSafe: 'à°ˆ à°µà±ˆà°¯à°²à± à°µà°¿à°¨à°¿à°¯à±‹à°—à°¾à°¨à°¿à°•à°¿ à°¸à±à°°à°•à±à°·à°¿à°¤à°‚.',
    voiceUnsafe: 'à°ˆ à°µà±ˆà°¯à°²à± à°µà°¿à°¨à°¿à°¯à±‹à°—à°¾à°¨à°¿à°•à°¿ à°¸à±à°°à°•à±à°·à°¿à°¤à°‚ à°•à°¾à°¦à±.',
    voiceRetry: 'à°ˆ à°•à±‹à°¡à±â€Œà°¨à± à°§à±ƒà°µà±€à°•à°°à°¿à°‚à°šà°²à±‡à°•à°ªà±‹à°¯à°¾à°¨à±. à°¦à°¯à°šà±‡à°¸à°¿ à°•à°¿à°‚à°¦ à°‰à°¨à±à°¨ à°•à±‹à°¡à±â€Œà°¨à± à°®à°³à±à°²à±€ à°šà±‚à°¸à°¿ à°¨à°®à±‹à°¦à± à°šà±‡à°¯à°‚à°¡à°¿.',
  },
  ta: {
    back: 'à®ªà®¿à®©à¯à®©à®¾à®²à¯',
    title: 'à®•à¯‹à®Ÿà®¾à®²à¯ à®µà®¯à®²à¯ à®ªà®¾à®¤à¯à®•à®¾à®ªà¯à®ªà¯ˆ à®ªà®¾à®°à¯à®•à¯à®•à®µà¯à®®à¯',
    helper: 'à®µà®¯à®²à®¿à®©à¯ à®…à®Ÿà®¿à®¯à®¿à®²à¯ à®‰à®³à¯à®³ à®•à¯‹à®Ÿà¯ˆ à®‰à®³à¯à®³à®¿à®Ÿà¯à®™à¯à®•à®³à¯.',
    codeHint: 'à®•à¯€à®´à¯‡ à®‡à®°à¯à®•à¯à®•à¯à®®à¯ à®•à¯‹à®Ÿà¯ˆ à®‡à®Ÿà¯à®™à¯à®•à®³à¯',
    pinLabel: 'à®µà®¯à®²à¯ à®•à¯‹à®Ÿà¯',
    placeholder: 'à®•à¯‹à®Ÿà¯ˆ à®‰à®³à¯à®³à®¿à®Ÿà¯à®™à¯à®•à®³à¯',
    check: 'à®šà®°à®¿ à®ªà®¾à®°à¯à®•à¯à®•',
    listenAgain: 'à®®à¯€à®£à¯à®Ÿà¯à®®à¯ à®•à¯‡à®³à¯à®™à¯à®•à®³à¯',
    safeTitle: 'à®ªà®¯à®©à¯à®ªà®Ÿà¯à®¤à¯à®¤ à®ªà®¾à®¤à¯à®•à®¾à®ªà¯à®ªà®¾à®©à®¤à¯',
    safeSubtitle: 'à®‡à®¨à¯à®¤ à®µà®¯à®²à¯ à®ªà®¯à®©à¯à®ªà®Ÿà¯à®¤à¯à®¤ à®ªà®¾à®¤à¯à®•à®¾à®ªà¯à®ªà®¾à®©à®¤à¯.',
    unsafeTitle: 'à®ªà®¯à®©à¯à®ªà®Ÿà¯à®¤à¯à®¤ à®ªà®¾à®¤à¯à®•à®¾à®ªà¯à®ªà®¿à®²à¯à®²à¯ˆ',
    unsafeSubtitle: 'à®‡à®¨à¯à®¤ à®µà®¯à®²à¯ à®ªà®¯à®©à¯à®ªà®Ÿà¯à®¤à¯à®¤ à®ªà®¾à®¤à¯à®•à®¾à®ªà¯à®ªà®¿à®²à¯à®²à¯ˆ.',
    notFound: 'à®‡à®¨à¯à®¤ à®•à¯‹à®Ÿà¯ à®•à®¿à®Ÿà¯ˆà®•à¯à®•à®µà®¿à®²à¯à®²à¯ˆ. à®¤à®¯à®µà¯ à®šà¯†à®¯à¯à®¤à¯ à®®à¯€à®£à¯à®Ÿà¯à®®à¯ à®šà®°à®¿à®ªà®¾à®°à¯à®•à¯à®•à®µà¯à®®à¯.',
    unavailable: 'à®‡à®ªà¯à®ªà¯‹à®¤à¯ à®‡à®¨à¯à®¤ à®•à¯‹à®Ÿà¯ˆ à®šà®°à®¿à®ªà®¾à®°à¯à®•à¯à®• à®®à¯à®Ÿà®¿à®¯à®µà®¿à®²à¯à®²à¯ˆ. à®®à¯€à®£à¯à®Ÿà¯à®®à¯ à®®à¯à®¯à®±à¯à®šà®¿à®•à¯à®•à®µà¯à®®à¯.',
    voiceIntro: 'à®¤à®¯à®µà¯ à®šà¯†à®¯à¯à®¤à¯ à®‡à®¨à¯à®¤ à®µà®¯à®²à®¿à®©à¯ à®…à®Ÿà®¿à®¯à®¿à®²à¯ à®‰à®³à¯à®³ à®•à¯‹à®Ÿà¯ˆ à®‰à®³à¯à®³à®¿à®Ÿà¯à®™à¯à®•à®³à¯.',
    voiceSafe: 'à®‡à®¨à¯à®¤ à®µà®¯à®²à¯ à®ªà®¯à®©à¯à®ªà®Ÿà¯à®¤à¯à®¤ à®ªà®¾à®¤à¯à®•à®¾à®ªà¯à®ªà®¾à®©à®¤à¯.',
    voiceUnsafe: 'à®‡à®¨à¯à®¤ à®µà®¯à®²à¯ à®ªà®¯à®©à¯à®ªà®Ÿà¯à®¤à¯à®¤ à®ªà®¾à®¤à¯à®•à®¾à®ªà¯à®ªà®¿à®²à¯à®²à¯ˆ.',
    voiceRetry: 'à®‡à®¨à¯à®¤ à®•à¯‹à®Ÿà¯ˆ à®šà®°à®¿à®ªà®¾à®°à¯à®•à¯à®• à®®à¯à®Ÿà®¿à®¯à®µà®¿à®²à¯à®²à¯ˆ. à®¤à®¯à®µà¯ à®šà¯†à®¯à¯à®¤à¯ à®•à¯€à®´à¯‡ à®‰à®³à¯à®³ à®•à¯‹à®Ÿà¯ˆ à®®à¯€à®£à¯à®Ÿà¯à®®à¯ à®ªà®¾à®°à¯à®¤à¯à®¤à¯ à®‰à®³à¯à®³à®¿à®Ÿà¯à®™à¯à®•à®³à¯.',
  },
  kn: {
    back: 'à²¹à²¿à²‚à²¦à³†',
    title: 'à²•à³‹à²¡à³ à²®à³‚à²²à²• à²µà³ˆà²¯à²²à³ à²¸à³à²°à²•à³à²·à²¤à³† à²¨à³‹à²¡à²¿',
    helper: 'à²µà³ˆà²¯à²²à³ à²•à³†à²³à²­à²¾à²—à²¦à²²à³à²²à²¿à²°à³à²µ à²•à³‹à²¡à³ à²…à²¨à³à²¨à³ à²¨à²®à³‚à²¦à²¿à²¸à²¿.',
    codeHint: 'à²•à³†à²³à²—à²¿à²¨ à²•à³‹à²¡à³ à²¹à²¾à²•à²¿',
    pinLabel: 'à²µà³ˆà²¯à²²à³ à²•à³‹à²¡à³',
    placeholder: 'à²•à³‹à²¡à³ à²¨à²®à³‚à²¦à²¿à²¸à²¿',
    check: 'à²ªà²°à²¿à²¶à³€à²²à²¿à²¸à²¿',
    listenAgain: 'à²®à²¤à³à²¤à³† à²•à³‡à²³à²¿',
    safeTitle: 'à²¬à²³à²•à³†à²—à²¾à²—à²¿ à²¸à³à²°à²•à³à²·à²¿à²¤',
    safeSubtitle: 'à²ˆ à²µà³ˆà²¯à²²à³ à²¬à²³à²•à³†à²—à²¾à²—à²¿ à²¸à³à²°à²•à³à²·à²¿à²¤à²µà²¾à²—à²¿à²¦à³†.',
    unsafeTitle: 'à²¬à²³à²•à³†à²—à²¾à²—à²¿ à²¸à³à²°à²•à³à²·à²¿à²¤à²µà²²à³à²²',
    unsafeSubtitle: 'à²ˆ à²µà³ˆà²¯à²²à³ à²¬à²³à²•à³†à²—à²¾à²—à²¿ à²¸à³à²°à²•à³à²·à²¿à²¤à²µà²²à³à²².',
    notFound: 'à²ˆ à²•à³‹à²¡à³ à²¸à²¿à²—à²²à²¿à²²à³à²². à²¦à²¯à²µà²¿à²Ÿà³à²Ÿà³ à²®à²¤à³à²¤à³† à²ªà²°à²¿à²¶à³€à²²à²¿à²¸à²¿.',
    unavailable: 'à²ˆà²— à²ˆ à²•à³‹à²¡à³ à²ªà²°à²¿à²¶à³€à²²à²¿à²¸à²²à³ à²†à²—à³à²¤à³à²¤à²¿à²²à³à²². à²®à²¤à³à²¤à³† à²ªà³à²°à²¯à²¤à³à²¨à²¿à²¸à²¿.',
    voiceIntro: 'à²¦à²¯à²µà²¿à²Ÿà³à²Ÿà³ à²ˆ à²µà³ˆà²¯à²²à³â€Œà²¨ à²•à³†à²³à²­à²¾à²—à²¦à²²à³à²²à²¿à²°à³à²µ à²•à³‹à²¡à³ à²…à²¨à³à²¨à³ à²¨à²®à³‚à²¦à²¿à²¸à²¿.',
    voiceSafe: 'à²ˆ à²µà³ˆà²¯à²²à³ à²¬à²³à²•à³†à²—à²¾à²—à²¿ à²¸à³à²°à²•à³à²·à²¿à²¤à²µà²¾à²—à²¿à²¦à³†.',
    voiceUnsafe: 'à²ˆ à²µà³ˆà²¯à²²à³ à²¬à²³à²•à³†à²—à²¾à²—à²¿ à²¸à³à²°à²•à³à²·à²¿à²¤à²µà²²à³à²².',
    voiceRetry: 'à²ˆ à²•à³‹à²¡à³ à²¦à³ƒà²¢à²ªà²¡à²¿à²¸à²²à²¿à²²à³à²². à²¦à²¯à²µà²¿à²Ÿà³à²Ÿà³ à²•à³†à²³à²—à²¿à²¨ à²•à³‹à²¡à³ à²…à²¨à³à²¨à³ à²®à²¤à³à²¤à³† à²¨à³‹à²¡à²¿ à²¨à²®à³‚à²¦à²¿à²¸à²¿.',
  },
  gu: {
    back: 'àªªàª¾àª›àª¾',
    title: 'àª•à«‹àª¡àª¥à«€ àªµàª¾àª¯àª² àª¸à«àª°àª•à«àª·àª¾ àª¤àªªàª¾àª¸à«‹',
    helper: 'àªµàª¾àª¯àª²àª¨à«€ àª¨à«€àªšà«‡ àª²àª–à«‡àª²à«‹ àª•à«‹àª¡ àª¦àª¾àª–àª² àª•àª°à«‹.',
    codeHint: 'àª¨à«€àªšà«‡àª¨à«‹ àª•à«‹àª¡ àª…àª¹à«€àª‚ àª¨àª¾àª–à«‹',
    pinLabel: 'àªµàª¾àª¯àª² àª•à«‹àª¡',
    placeholder: 'àª•à«‹àª¡ àª¦àª¾àª–àª² àª•àª°à«‹',
    check: 'àª¤àªªàª¾àª¸à«‹',
    listenAgain: 'àª«àª°à«€ àª¸àª¾àª‚àª­àª³à«‹',
    safeTitle: 'àªµàªªàª°àª¾àª¶ àª®àª¾àªŸà«‡ àª¸à«àª°àª•à«àª·àª¿àª¤',
    safeSubtitle: 'àª† àªµàª¾àª¯àª² àªµàªªàª°àª¾àª¶ àª®àª¾àªŸà«‡ àª¸à«àª°àª•à«àª·àª¿àª¤ àª›à«‡.',
    unsafeTitle: 'àªµàªªàª°àª¾àª¶ àª®àª¾àªŸà«‡ àª¸à«àª°àª•à«àª·àª¿àª¤ àª¨àª¥à«€',
    unsafeSubtitle: 'àª† àªµàª¾àª¯àª² àªµàªªàª°àª¾àª¶ àª®àª¾àªŸà«‡ àª¸à«àª°àª•à«àª·àª¿àª¤ àª¨àª¥à«€.',
    notFound: 'àª† àª•à«‹àª¡ àª®àª³à«àª¯à«‹ àª¨àª¥à«€. àª•à«ƒàªªàª¾ àª•àª°à«€àª¨à«‡ àª«àª°à«€ àª¤àªªàª¾àª¸à«‹.',
    unavailable: 'àª¹àª®àª£àª¾àª‚ àª† àª•à«‹àª¡ àªšàª•àª¾àª¸à«€ àª¶àª•àª¾àª¤à«‹ àª¨àª¥à«€. àª«àª°à«€ àªªà«àª°àª¯àª¤à«àª¨ àª•àª°à«‹.',
    voiceIntro: 'àª•à«ƒàªªàª¾ àª•àª°à«€àª¨à«‡ àª† àªµàª¾àª¯àª²àª¨à«€ àª¨à«€àªšà«‡ àª²àª–à«‡àª²à«‹ àª•à«‹àª¡ àª¦àª¾àª–àª² àª•àª°à«‹.',
    voiceSafe: 'àª† àªµàª¾àª¯àª² àªµàªªàª°àª¾àª¶ àª®àª¾àªŸà«‡ àª¸à«àª°àª•à«àª·àª¿àª¤ àª›à«‡.',
    voiceUnsafe: 'àª† àªµàª¾àª¯àª² àªµàªªàª°àª¾àª¶ àª®àª¾àªŸà«‡ àª¸à«àª°àª•à«àª·àª¿àª¤ àª¨àª¥à«€.',
    voiceRetry: 'àª¹à«àª‚ àª† àª•à«‹àª¡ àªšàª•àª¾àª¸à«€ àª¶àª•à«€ àª¨àª¥à«€. àª•à«ƒàªªàª¾ àª•àª°à«€àª¨à«‡ àª¨à«€àªšà«‡àª¨à«‹ àª•à«‹àª¡ àª«àª°à«€ àªœà«‹àªˆàª¨à«‡ àª¦àª¾àª–àª² àª•àª°à«‹.',
  },
  ml: {
    back: 'à´¤à´¿à´°à´¿à´šàµà´šàµ',
    title: 'à´•àµ‹à´¡àµ à´‰à´ªà´¯àµ‹à´—à´¿à´šàµà´šàµ à´µà´¯à´²àµâ€ à´¸àµà´°à´•àµà´· à´•à´¾à´£àµà´•',
    helper: 'à´µà´¯à´²à´¿à´¨àµà´±àµ† à´…à´Ÿà´¿à´¯à´¿à´²àµâ€ à´‰à´³àµà´³ à´•àµ‹à´¡àµ à´¨à´²àµâ€à´•àµà´•.',
    codeHint: 'à´¤à´¾à´´àµ†à´¯àµà´³àµà´³ à´•àµ‹à´¡àµ à´‡à´µà´¿à´Ÿàµ† à´‡à´Ÿàµà´•',
    pinLabel: 'à´µà´¯à´²àµâ€ à´•àµ‹à´¡àµ',
    placeholder: 'à´•àµ‹à´¡àµ à´¨à´²àµâ€à´•àµà´•',
    check: 'à´ªà´°à´¿à´¶àµ‹à´§à´¿à´•àµà´•àµà´•',
    listenAgain: 'à´µàµ€à´£àµà´Ÿàµà´‚ à´•àµ‡àµ¾à´•àµà´•àµ‚',
    safeTitle: 'à´‰à´ªà´¯àµ‹à´—à´¤àµà´¤à´¿à´¨àµ à´¸àµà´°à´•àµà´·à´¿à´¤à´‚',
    safeSubtitle: 'à´ˆ à´µà´¯à´²àµâ€ à´‰à´ªà´¯àµ‹à´—à´¿à´•àµà´•à´¾à´¨àµâ€ à´¸àµà´°à´•àµà´·à´¿à´¤à´®à´¾à´£àµ.',
    unsafeTitle: 'à´‰à´ªà´¯àµ‹à´—à´¤àµà´¤à´¿à´¨àµ à´¸àµà´°à´•àµà´·à´¿à´¤à´®à´²àµà´²',
    unsafeSubtitle: 'à´ˆ à´µà´¯à´²àµâ€ à´‰à´ªà´¯àµ‹à´—à´¿à´•àµà´•à´¾à´¨àµâ€ à´¸àµà´°à´•àµà´·à´¿à´¤à´®à´²àµà´².',
    notFound: 'à´ˆ à´•àµ‹à´¡àµ à´•à´£àµà´Ÿàµ†à´¤àµà´¤à´¾à´¨à´¾à´¯à´¿à´²àµà´². à´¦à´¯à´µà´¾à´¯à´¿ à´µàµ€à´£àµà´Ÿàµà´‚ à´ªà´°à´¿à´¶àµ‹à´§à´¿à´•àµà´•àµà´•.',
    unavailable: 'à´‡à´ªàµà´ªàµ‹àµ¾ à´ˆ à´•àµ‹à´¡àµ à´ªà´°à´¿à´¶àµ‹à´§à´¿à´•àµà´•à´¾àµ» à´•à´´à´¿à´¯àµà´¨àµà´¨à´¿à´²àµà´². à´µàµ€à´£àµà´Ÿàµà´‚ à´¶àµà´°à´®à´¿à´•àµà´•àµà´•.',
    voiceIntro: 'à´¦à´¯à´µà´¾à´¯à´¿ à´ˆ à´µà´¯à´²à´¿à´¨àµà´±àµ† à´…à´Ÿà´¿à´¯à´¿à´²àµâ€ à´‰à´³àµà´³ à´•àµ‹à´¡àµ à´¨à´²àµâ€à´•àµà´•.',
    voiceSafe: 'à´ˆ à´µà´¯à´²àµâ€ à´‰à´ªà´¯àµ‹à´—à´¿à´•àµà´•à´¾à´¨àµâ€ à´¸àµà´°à´•àµà´·à´¿à´¤à´®à´¾à´£àµ.',
    voiceUnsafe: 'à´ˆ à´µà´¯à´²àµâ€ à´‰à´ªà´¯àµ‹à´—à´¿à´•àµà´•à´¾à´¨àµâ€ à´¸àµà´°à´•àµà´·à´¿à´¤à´®à´²àµà´².',
    voiceRetry: 'à´ˆ à´•àµ‹à´¡àµ à´ªà´°à´¿à´¶àµ‹à´§à´¿à´•àµà´•à´¾à´¨à´¾à´¯à´¿à´²àµà´². à´¦à´¯à´µà´¾à´¯à´¿ à´¤à´¾à´´àµ†à´¯àµà´³àµà´³ à´•àµ‹à´¡àµ à´µàµ€à´£àµà´Ÿàµà´‚ à´¨àµ‹à´•àµà´•à´¿ à´¨à´²àµâ€à´•àµà´•.',
  },
  pa: {
    back: 'à¨µà¨¾à¨ªà¨¸',
    title: 'à¨•à©‹à¨¡ à¨¨à¨¾à¨² à¨µà¨¾à¨‡à¨² à¨¦à©€ à¨¸à©à¨°à©±à¨–à¨¿à¨† à¨¦à©‡à¨–à©‹',
    helper: 'à¨µà¨¾à¨‡à¨² à¨¦à©‡ à¨¹à©‡à¨ à¨¾à¨‚ à¨²à¨¿à¨–à¨¿à¨† à¨•à©‹à¨¡ à¨¦à¨°à¨œ à¨•à¨°à©‹à¥¤',
    codeHint: 'à¨¹à©‡à¨ à¨¾à¨‚ à¨µà¨¾à¨²à¨¾ à¨•à©‹à¨¡ à¨‡à©±à¨¥à©‡ à¨ªà¨¾à¨“',
    pinLabel: 'à¨µà¨¾à¨‡à¨² à¨•à©‹à¨¡',
    placeholder: 'à¨•à©‹à¨¡ à¨¦à¨°à¨œ à¨•à¨°à©‹',
    check: 'à¨šà©ˆà©±à¨• à¨•à¨°à©‹',
    listenAgain: 'à¨«à¨¿à¨° à¨¸à©à¨£à©‹',
    safeTitle: 'à¨µà¨°à¨¤à©‹à¨‚ à¨²à¨ˆ à¨¸à©à¨°à©±à¨–à¨¿à¨…à¨¤',
    safeSubtitle: 'à¨‡à¨¹ à¨µà¨¾à¨‡à¨² à¨µà¨°à¨¤à©‹à¨‚ à¨²à¨ˆ à¨¸à©à¨°à©±à¨–à¨¿à¨…à¨¤ à¨¹à©ˆà¥¤',
    unsafeTitle: 'à¨µà¨°à¨¤à©‹à¨‚ à¨²à¨ˆ à¨¸à©à¨°à©±à¨–à¨¿à¨…à¨¤ à¨¨à¨¹à©€à¨‚',
    unsafeSubtitle: 'à¨‡à¨¹ à¨µà¨¾à¨‡à¨² à¨µà¨°à¨¤à©‹à¨‚ à¨²à¨ˆ à¨¸à©à¨°à©±à¨–à¨¿à¨…à¨¤ à¨¨à¨¹à©€à¨‚ à¨¹à©ˆà¥¤',
    notFound: 'à¨‡à¨¹ à¨•à©‹à¨¡ à¨¨à¨¹à©€à¨‚ à¨®à¨¿à¨²à¨¿à¨†à¥¤ à¨•à¨¿à¨°à¨ªà¨¾ à¨•à¨°à¨•à©‡ à¨®à©à©œ à¨šà©ˆà©±à¨• à¨•à¨°à©‹à¥¤',
    unavailable: 'à¨‡à¨¸ à¨µà©‡à¨²à©‡ à¨‡à¨¹ à¨•à©‹à¨¡ à¨œà¨¾à¨‚à¨šà¨¿à¨† à¨¨à¨¹à©€à¨‚ à¨œà¨¾ à¨¸à¨•à¨¦à¨¾à¥¤ à¨•à¨¿à¨°à¨ªà¨¾ à¨•à¨°à¨•à©‡ à¨«à¨¿à¨° à¨•à©‹à¨¸à¨¼à¨¿à¨¸à¨¼ à¨•à¨°à©‹à¥¤',
    voiceIntro: 'à¨•à¨¿à¨°à¨ªà¨¾ à¨•à¨°à¨•à©‡ à¨‡à¨¸ à¨µà¨¾à¨‡à¨² à¨¦à©‡ à¨¹à©‡à¨ à¨¾à¨‚ à¨²à¨¿à¨–à¨¿à¨† à¨•à©‹à¨¡ à¨¦à¨°à¨œ à¨•à¨°à©‹à¥¤',
    voiceSafe: 'à¨‡à¨¹ à¨µà¨¾à¨‡à¨² à¨µà¨°à¨¤à©‹à¨‚ à¨²à¨ˆ à¨¸à©à¨°à©±à¨–à¨¿à¨…à¨¤ à¨¹à©ˆà¥¤',
    voiceUnsafe: 'à¨‡à¨¹ à¨µà¨¾à¨‡à¨² à¨µà¨°à¨¤à©‹à¨‚ à¨²à¨ˆ à¨¸à©à¨°à©±à¨–à¨¿à¨…à¨¤ à¨¨à¨¹à©€à¨‚ à¨¹à©ˆà¥¤',
    voiceRetry: 'à¨®à©ˆà¨‚ à¨‡à¨¸ à¨•à©‹à¨¡ à¨¦à©€ à¨ªà©à¨¸à¨¼à¨Ÿà©€ à¨¨à¨¹à©€à¨‚ à¨•à¨° à¨¸à¨•à©€à¥¤ à¨•à¨¿à¨°à¨ªà¨¾ à¨•à¨°à¨•à©‡ à¨¹à©‡à¨ à¨¾à¨‚ à¨µà¨¾à¨²à¨¾ à¨•à©‹à¨¡ à¨®à©à©œ à¨¦à©‡à¨– à¨•à©‡ à¨¦à¨°à¨œ à¨•à¨°à©‹à¥¤',
  },
  or: {
    back: 'à¬ªà¬›à¬•à­',
    title: 'à¬•à­‹à¬¡à­ à¬¦à­‡à¬‡ à¬­à¬¾à¬‡à¬†à¬²à­ à¬¸à­à¬°à¬•à­à¬·à¬¾ à¬¦à­‡à¬–à¬¨à­à¬¤à­',
    helper: 'à¬­à¬¾à¬‡à¬†à¬²à­â€Œà¬° à¬¤à¬³à­‡ à¬¥à¬¿à¬¬à¬¾ à¬•à­‹à¬¡à­ à¬²à­‡à¬–à¬¨à­à¬¤à­à¥¤',
    codeHint: 'à¬¤à¬³à¬° à¬•à­‹à¬¡à­ à¬à¬ à¬¾à¬°à­‡ à¬¦à¬¿à¬…à¬¨à­à¬¤à­',
    pinLabel: 'à¬­à¬¾à¬‡à¬†à¬²à­ à¬•à­‹à¬¡à­',
    placeholder: 'à¬•à­‹à¬¡à­ à¬²à­‡à¬–à¬¨à­à¬¤à­',
    check: 'à¬¦à­‡à¬–à¬¨à­à¬¤à­',
    listenAgain: 'à¬ªà­à¬£à¬¿ à¬¶à­à¬£à¬¨à­à¬¤à­',
    safeTitle: 'à¬¬à­à­Ÿà¬¬à¬¹à¬¾à¬° à¬ªà¬¾à¬‡à¬ à¬¸à­à¬°à¬•à­à¬·à¬¿à¬¤',
    safeSubtitle: 'à¬à¬¹à¬¿ à¬­à¬¾à¬‡à¬†à¬²à­ à¬¬à­à­Ÿà¬¬à¬¹à¬¾à¬° à¬ªà¬¾à¬‡à¬ à¬¸à­à¬°à¬•à­à¬·à¬¿à¬¤à¥¤',
    unsafeTitle: 'à¬¬à­à­Ÿà¬¬à¬¹à¬¾à¬° à¬ªà¬¾à¬‡à¬ à¬¸à­à¬°à¬•à­à¬·à¬¿à¬¤ à¬¨à­à¬¹à­‡à¬',
    unsafeSubtitle: 'à¬à¬¹à¬¿ à¬­à¬¾à¬‡à¬†à¬²à­ à¬¬à­à­Ÿà¬¬à¬¹à¬¾à¬° à¬ªà¬¾à¬‡à¬ à¬¸à­à¬°à¬•à­à¬·à¬¿à¬¤ à¬¨à­à¬¹à­‡à¬à¥¤',
    notFound: 'à¬à¬¹à¬¿ à¬•à­‹à¬¡à­ à¬®à¬¿à¬³à¬¿à¬²à¬¾ à¬¨à¬¾à¬¹à¬¿à¬à¥¤ à¬¦à­Ÿà¬¾à¬•à¬°à¬¿ à¬ªà­à¬£à¬¿ à¬¯à¬¾à¬žà­à¬š à¬•à¬°à¬¨à­à¬¤à­à¥¤',
    unavailable: 'à¬à¬¬à­‡ à¬à¬¹à¬¿ à¬•à­‹à¬¡à­ à¬¯à¬¾à¬žà­à¬š à¬•à¬°à¬¾à¬¯à¬¾à¬‡à¬ªà¬¾à¬°à­à¬¨à¬¾à¬¹à¬¿à¬à¥¤ à¬ªà­à¬£à¬¿ à¬šà­‡à¬·à­à¬Ÿà¬¾ à¬•à¬°à¬¨à­à¬¤à­à¥¤',
    voiceIntro: 'à¬¦à­Ÿà¬¾à¬•à¬°à¬¿ à¬à¬¹à¬¿ à¬­à¬¾à¬‡à¬†à¬²à­â€Œà¬° à¬¤à¬³à­‡ à¬¥à¬¿à¬¬à¬¾ à¬•à­‹à¬¡à­ à¬²à­‡à¬–à¬¨à­à¬¤à­à¥¤',
    voiceSafe: 'à¬à¬¹à¬¿ à¬­à¬¾à¬‡à¬†à¬²à­ à¬¬à­à­Ÿà¬¬à¬¹à¬¾à¬° à¬ªà¬¾à¬‡à¬ à¬¸à­à¬°à¬•à­à¬·à¬¿à¬¤à¥¤',
    voiceUnsafe: 'à¬à¬¹à¬¿ à¬­à¬¾à¬‡à¬†à¬²à­ à¬¬à­à­Ÿà¬¬à¬¹à¬¾à¬° à¬ªà¬¾à¬‡à¬ à¬¸à­à¬°à¬•à­à¬·à¬¿à¬¤ à¬¨à­à¬¹à­‡à¬à¥¤',
    voiceRetry: 'à¬®à­à¬ à¬à¬¹à¬¿ à¬•à­‹à¬¡à­ à¬¯à¬¾à¬žà­à¬š à¬•à¬°à¬¿à¬ªà¬¾à¬°à¬¿à¬²à¬¿ à¬¨à¬¾à¬¹à¬¿à¬à¥¤ à¬¦à­Ÿà¬¾à¬•à¬°à¬¿ à¬¤à¬³à¬° à¬•à­‹à¬¡à­ à¬ªà­à¬£à¬¿ à¬¦à­‡à¬–à¬¿ à¬²à­‡à¬–à¬¨à­à¬¤à­à¥¤',
  },
  as: {
    back: 'à¦‰à¦­à¦¤à¦¿ à¦¯à¦¾à¦“à¦•',
    title: "à¦•'à¦¡à§‡à§°à§‡ à¦­à¦¾à§Ÿà§‡à¦²à§° à¦¸à§à§°à¦•à§à¦·à¦¾ à¦šà¦¾à¦“à¦•",
    helper: "à¦­à¦¾à§Ÿà§‡à¦²à§° à¦¤à¦²à¦¤ à¦²à¦¿à¦–à¦¾ à¦•'à¦¡à¦Ÿà§‹ à¦²à¦¿à¦–à¦•à¥¤",
    codeHint: "à¦¤à¦²à§° à¦•'à¦¡à¦Ÿà§‹ à¦‡à§Ÿà¦¾à¦¤ à¦¦à¦¿à§Ÿà¦•",
    pinLabel: "à¦­à¦¾à§Ÿà§‡à¦² à¦•'à¦¡",
    placeholder: "à¦•'à¦¡ à¦²à¦¿à¦–à¦•",
    check: 'à¦šà¦¾à¦“à¦•',
    listenAgain: 'à¦†à¦•à§Œ à¦¶à§à¦¨à¦•',
    safeTitle: 'à¦¬à§à¦¯à§±à¦¹à¦¾à§°à§° à¦¬à¦¾à¦¬à§‡ à¦¸à§à§°à¦•à§à¦·à¦¿à¦¤',
    safeSubtitle: 'à¦à¦‡ à¦­à¦¾à§Ÿà§‡à¦² à¦¬à§à¦¯à§±à¦¹à¦¾à§°à§° à¦¬à¦¾à¦¬à§‡ à¦¸à§à§°à¦•à§à¦·à¦¿à¦¤à¥¤',
    unsafeTitle: 'à¦¬à§à¦¯à§±à¦¹à¦¾à§°à§° à¦¬à¦¾à¦¬à§‡ à¦¸à§à§°à¦•à§à¦·à¦¿à¦¤ à¦¨à¦¹à§Ÿ',
    unsafeSubtitle: 'à¦à¦‡ à¦­à¦¾à§Ÿà§‡à¦² à¦¬à§à¦¯à§±à¦¹à¦¾à§°à§° à¦¬à¦¾à¦¬à§‡ à¦¸à§à§°à¦•à§à¦·à¦¿à¦¤ à¦¨à¦¹à§Ÿà¥¤',
    notFound: "à¦à¦‡ à¦•'à¦¡à¦Ÿà§‹ à¦ªà§‹à§±à¦¾ à¦¨à¦—'à¦²à¥¤ à¦…à¦¨à§à¦—à§à§°à¦¹ à¦•à§°à¦¿ à¦ªà§à¦¨à§° à¦šà¦¾à¦‡ à¦²à¦¿à¦–à¦•à¥¤",
    unavailable: "à¦à¦¤à¦¿à§Ÿà¦¾ à¦à¦‡ à¦•'à¦¡à¦Ÿà§‹ à¦¯à¦¾à¦šà¦¾à¦‡ à¦•à§°à¦¿à¦¬ à¦ªà§°à¦¾ à¦¨à¦¾à¦‡à¥¤ à¦ªà§à¦¨à§° à¦šà§‡à¦·à§à¦Ÿà¦¾ à¦•à§°à¦•à¥¤",
    voiceIntro: "à¦…à¦¨à§à¦—à§à§°à¦¹ à¦•à§°à¦¿ à¦à¦‡ à¦­à¦¾à§Ÿà§‡à¦²à§° à¦¤à¦²à¦¤ à¦²à¦¿à¦–à¦¾ à¦•'à¦¡à¦Ÿà§‹ à¦²à¦¿à¦–à¦•à¥¤",
    voiceSafe: 'à¦à¦‡ à¦­à¦¾à§Ÿà§‡à¦² à¦¬à§à¦¯à§±à¦¹à¦¾à§°à§° à¦¬à¦¾à¦¬à§‡ à¦¸à§à§°à¦•à§à¦·à¦¿à¦¤à¥¤',
    voiceUnsafe: 'à¦à¦‡ à¦­à¦¾à§Ÿà§‡à¦² à¦¬à§à¦¯à§±à¦¹à¦¾à§°à§° à¦¬à¦¾à¦¬à§‡ à¦¸à§à§°à¦•à§à¦·à¦¿à¦¤ à¦¨à¦¹à§Ÿà¥¤',
    voiceRetry: "à¦®à¦‡ à¦à¦‡ à¦•'à¦¡à¦Ÿà§‹ à¦¯à¦¾à¦šà¦¾à¦‡ à¦•à§°à¦¿à¦¬ à¦¨à§‹à§±à¦¾à§°à¦¿à¦²à§‹à¦à¥¤ à¦…à¦¨à§à¦—à§à§°à¦¹ à¦•à§°à¦¿ à¦¤à¦²à§° à¦•'à¦¡à¦Ÿà§‹ à¦ªà§à¦¨à§° à¦šà¦¾à¦‡ à¦²à¦¿à¦–à¦•à¥¤",
  },
};

const STORAGE_KEY = 'raksha-setu-container-pin';

function getOutcomeState(payload: MiddlewarePinPayload | null) {
  if (!payload) return null;
  return payload.outcome?.safeForUse || payload.outcome?.code === 'SAFE_FOR_USE' ? 'safe' : 'unsafe';
}

function VialPinDemo({ hint }: { hint: string }) {
  return (
    <div className="relative overflow-hidden rounded-[32px] border border-blue-100 bg-blue-50 px-4 py-5 shadow-sm dark:border-blue-900/40 dark:bg-slate-900">
      <div className="relative mx-auto h-[270px] w-full max-w-[300px]">
        <div className="absolute right-2 top-5 max-w-[132px] rounded-2xl bg-white px-3 py-2 text-[11px] font-bold leading-5 text-blue-700 shadow-sm ring-1 ring-blue-100 dark:bg-slate-900 dark:text-blue-300 dark:ring-blue-900/50">
          {hint}
        </div>

        <div className="absolute right-[118px] top-12 h-[110px] w-px bg-blue-300 dark:bg-blue-700" />
        <ArrowDown className="absolute right-[106px] top-[150px] h-8 w-8 animate-bounce text-blue-500 dark:text-blue-300" />

        <div className="absolute left-1/2 top-2 flex -translate-x-1/2 flex-col items-center">
          <div className="h-8 w-24 rounded-t-[18px] bg-blue-600 shadow-md" />
          <div className="-mt-1 h-4 w-12 rounded-b-xl bg-blue-800/90" />
        </div>

        <div className="absolute left-1/2 top-10 h-[185px] w-[134px] -translate-x-1/2 rounded-[34px] border-[5px] border-blue-100 bg-white shadow-[0_30px_60px_-40px_rgba(37,99,235,0.55)] dark:border-slate-700 dark:bg-slate-900">
          <div className="absolute inset-x-3 top-5 rounded-[22px] border border-sky-100 bg-blue-50 px-3 py-5 text-center shadow-inner dark:border-sky-900/40 dark:bg-slate-800">
            <div className="mx-auto h-9 w-9 rounded-full bg-blue-600/10" />
            <div className="mt-3 space-y-1">
              <div className="mx-auto h-2 w-16 rounded-full bg-blue-200 dark:bg-blue-900/40" />
              <div className="mx-auto h-2 w-12 rounded-full bg-blue-100 dark:bg-blue-950/40" />
            </div>
          </div>

          <div className="absolute inset-x-3 bottom-3 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-center shadow-sm dark:border-amber-900/40 dark:bg-amber-950/30">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-amber-600 dark:text-amber-300">
              PIN
            </p>
            <p className="mt-1 text-lg font-black tracking-[0.22em] text-amber-700 dark:text-amber-100">
              472901
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

type PinStatusCardProps = {
  embedded?: boolean;
  className?: string;
};

export function PinStatusCard({ embedded = false, className = '' }: PinStatusCardProps) {
  const language = useAppStore((state) => state.language);
  const copy = PIN_STATUS_COPY[language] ?? PIN_STATUS_COPY.en;
  const guideRef = useRef<SwasthyaSewaGuideHandle | null>(null);
  const apiBase = useMemo(() => import.meta.env.BASE_URL.replace(/\/$/, ''), []);

  const [pin, setPin] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [loading, setLoading] = useState(false);
  const [payload, setPayload] = useState<MiddlewarePinPayload | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [voiceReplayToken, setVoiceReplayToken] = useState(0);

  const outcomeState = getOutcomeState(payload);
  const voicePrompt = useMemo(() => {
    if (lookupError) return copy.voiceRetry;
    if (outcomeState === 'safe') return copy.voiceSafe;
    if (outcomeState === 'unsafe') return copy.voiceUnsafe;
    return copy.voiceIntro;
  }, [copy, lookupError, outcomeState]);

  useEffect(() => {
    setVoiceReplayToken((value) => value + 1);
  }, [voicePrompt]);

  const handleLookup = async () => {
    const trimmedPin = pin.trim();
    if (!trimmedPin) {
      setPayload(null);
      setLookupError(copy.notFound);
      return;
    }

    setLoading(true);
    setLookupError('');

    try {
      const response = await fetch(
        `${apiBase}/api/hardware/middleware/pins/${encodeURIComponent(trimmedPin)}`,
      );
      const text = await response.text();
      const parsed = text ? JSON.parse(text) : {};

      if (!response.ok) {
        throw new Error('lookup_failed');
      }

      const nextPayload = parsed as MiddlewarePinPayload;
      if (nextPayload.lookup?.matched === false) {
        setPayload(null);
        setLookupError(copy.notFound);
        return;
      }

      setPayload(nextPayload);
      try {
        localStorage.setItem(STORAGE_KEY, trimmedPin);
      } catch {
        // Ignore local storage failures.
      }
    } catch {
      setPayload(null);
      setLookupError(copy.unavailable);
    } finally {
      setLoading(false);
    }
  };

  const isSafe = outcomeState === 'safe';

  return (
    <div className={embedded ? className : `min-h-full bg-gray-50 px-4 py-4 dark:bg-gray-950 ${className}`.trim()}>
      <SwasthyaSewaGuide
        ref={guideRef}
        prompt={voicePrompt}
        language={language}
        replayToken={voiceReplayToken}
        autoSpeak
        showUi={false}
      />

      <div className={`mx-auto flex w-full ${embedded ? 'max-w-none flex-col gap-3' : 'max-w-2xl flex-col gap-4'}`}>
        <section className={`relative overflow-hidden rounded-[32px] border shadow-sm dark:border-gray-800 dark:bg-gray-900 ${
          embedded
            ? 'border-blue-100 bg-slate-50/70 p-4 dark:border-blue-900/40 dark:bg-slate-950/40'
            : 'border-slate-200 bg-white p-5 shadow-[0_24px_60px_-40px_rgba(15,23,42,0.35)]'
        }`}>
          {!embedded && <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-blue-100/60 blur-3xl dark:bg-blue-900/20" />}
          {!embedded && <div className="absolute -left-10 bottom-0 h-28 w-28 rounded-full bg-cyan-100/60 blur-3xl dark:bg-cyan-900/20" />}

          <div className="relative flex flex-col gap-5">
            <div className="flex items-start justify-between gap-3">
              <div className="max-w-xl">
                <p className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.24em] text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-300">
                  {copy.pinLabel}
                </p>
                <h1 className={`mt-3 font-black tracking-tight text-gray-900 dark:text-white ${embedded ? 'text-lg sm:text-xl' : 'text-2xl'}`}>
                  {copy.title}
                </h1>
                <p className={`mt-2 leading-6 text-gray-600 dark:text-gray-300 ${embedded ? 'text-[13px]' : 'text-sm'}`}>
                  {copy.helper}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void guideRef.current?.replay()}
                className="inline-flex shrink-0 items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 transition-colors hover:bg-blue-100 dark:border-blue-900/40 dark:bg-blue-950/30 dark:text-blue-300 dark:hover:bg-blue-950/50"
              >
                <Volume2 size={14} />
                {copy.listenAgain}
              </button>
            </div>

            <div className={`grid gap-5 ${embedded ? 'lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)] lg:items-center' : ''}`}>
              <div>
                <VialPinDemo hint={copy.codeHint} />
              </div>

              <div className="space-y-4">
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-gray-700 dark:text-gray-200">
                    {copy.pinLabel}
                  </span>
                  <div className="flex items-center gap-2 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 focus-within:border-blue-500 focus-within:bg-white dark:border-gray-700 dark:bg-gray-800 dark:focus-within:bg-gray-900">
                    <Search size={18} className="text-gray-400" />
                    <input
                      value={pin}
                      onChange={(event) => setPin(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          void handleLookup();
                        }
                      }}
                      inputMode="numeric"
                      placeholder={copy.placeholder}
                      className="w-full bg-transparent text-base font-semibold text-gray-900 outline-none placeholder:text-gray-400 dark:text-white"
                    />
                  </div>
                </label>

                <button
                  type="button"
                  onClick={() => void handleLookup()}
                  disabled={loading}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 text-sm font-bold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {loading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                  {copy.check}
                </button>

                {lookupError && (
                  <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
                    {lookupError}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {payload && outcomeState && (
          <section
            className={`rounded-[32px] border p-5 shadow-sm ${
              isSafe
                ? 'border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950/30'
                : 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30'
            }`}
          >
            <div className={`flex flex-col items-center text-center ${embedded ? 'sm:flex-row sm:items-center sm:justify-between sm:text-left' : ''}`}>
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <div
                  className={`flex h-24 w-24 items-center justify-center rounded-full bg-white shadow-sm ${
                    isSafe
                      ? 'text-green-600 dark:bg-gray-900 dark:text-green-400'
                      : 'text-red-600 dark:bg-gray-900 dark:text-red-400'
                  }`}
                >
                  {isSafe ? <Check size={64} strokeWidth={3.5} /> : <X size={64} strokeWidth={3.5} />}
                </div>

                <div>
                  <h2
                    className={`text-2xl font-black tracking-tight ${
                      isSafe ? 'text-green-800 dark:text-green-100' : 'text-red-800 dark:text-red-100'
                    }`}
                  >
                    {isSafe ? copy.safeTitle : copy.unsafeTitle}
                  </h2>

                  <p
                    className={`mt-2 text-sm font-semibold ${
                      isSafe ? 'text-green-700 dark:text-green-200' : 'text-red-700 dark:text-red-200'
                    }`}
                  >
                    {isSafe ? copy.safeSubtitle : copy.unsafeSubtitle}
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-full bg-white px-4 py-2 text-sm font-bold text-gray-700 shadow-sm dark:bg-gray-900 dark:text-gray-200 sm:mt-0">
                {payload.container?.containerPin || payload.lookup?.value || pin.trim()}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

export default function PinStatus() {
  return <PinStatusCard />;
}
