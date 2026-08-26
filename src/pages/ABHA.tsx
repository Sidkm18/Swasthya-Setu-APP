import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation } from 'wouter';
import {
  ArrowLeft, Shield, CheckCircle, Smartphone, CreditCard,
  Eye, EyeOff, Download, Share2, RefreshCw, ChevronRight,
  AlertCircle, Info, Lock, Loader2, User, Heart, FileText,
  QrCode, Copy, Check, Star, Activity
} from 'lucide-react';
import { useGetUserProfile, useListChildren } from '@workspace/api-client-react';
import { useAppStore } from '@/store';
import SwasthyaSewaGuide from '@/components/SwasthyaSewaGuide';
import { getVoicePrompt } from '@/lib/voicePrompts';
import { extractNumericSpeech } from '@/lib/voice';
import type { Language } from '@/store';

const ABHA_STORAGE_KEY = 'swasthya-setu-abha-data';

type AbhaStep = 'home' | 'method' | 'aadhaar-input' | 'mobile-input' | 'otp' | 'success' | 'card';

interface AbhaData {
  abhaId: string;
  abhaAddress: string;
  name: string;
  dob: string;
  gender: string;
  mobile: string;
  linked: boolean;
}

const ABHA_TEXT: Record<Language, {
  subtitle: string;
  hero: string;
  benefitsTitle: string;
  benefits: [string, string, string];
  create: string;
  methodTitle: string;
  aadhaarTitle: string;
  mobileTitle: string;
  otpTitle: string;
  successTitle: string;
  successSubtitle: string;
  viewCard: string;
  healthProfile: string;
  linkedMobile: string;
  accountStatus: string;
  activeVerified: string;
  reset: string;
  resetConfirm: string;
  notSpecified: string;
}> = {
  en: { subtitle: 'Ayushman Bharat Health Account', hero: 'Create your 14-digit digital health ID for records and hospital use across India.', benefitsTitle: 'Benefits', benefits: ['Digital records', 'Hospital sharing', 'Vaccine history'], create: 'Create My ABHA ID', methodTitle: 'Choose Verification Method', aadhaarTitle: 'Enter Aadhaar Number', mobileTitle: 'Enter Mobile Number', otpTitle: 'Verify OTP', successTitle: 'ABHA ID Created', successSubtitle: 'Your health account is ready.', viewCard: 'View ABHA Card', healthProfile: 'Health Profile', linkedMobile: 'Linked Mobile', accountStatus: 'Account Status', activeVerified: 'Active and Verified', reset: 'Reset ABHA data on this device', resetConfirm: 'Reset your ABHA card from this device?', notSpecified: 'Not specified' },
  hi: { subtitle: 'à¤†à¤¯à¥à¤·à¥à¤®à¤¾à¤¨ à¤­à¤¾à¤°à¤¤ à¤¹à¥‡à¤²à¥à¤¥ à¤…à¤•à¤¾à¤‰à¤‚à¤Ÿ', hero: 'à¤­à¤¾à¤°à¤¤ à¤­à¤° à¤®à¥‡à¤‚ à¤°à¤¿à¤•à¥‰à¤°à¥à¤¡ à¤”à¤° à¤…à¤¸à¥à¤ªà¤¤à¤¾à¤² à¤‰à¤ªà¤¯à¥‹à¤— à¤•à¥‡ à¤²à¤¿à¤ 14 à¤…à¤‚à¤•à¥‹à¤‚ à¤•à¥€ à¤¡à¤¿à¤œà¤¿à¤Ÿà¤² à¤¹à¥‡à¤²à¥à¤¥ à¤†à¤ˆà¤¡à¥€ à¤¬à¤¨à¤¾à¤à¤‚à¥¤', benefitsTitle: 'à¤²à¤¾à¤­', benefits: ['à¤¡à¤¿à¤œà¤¿à¤Ÿà¤² à¤°à¤¿à¤•à¥‰à¤°à¥à¤¡', 'à¤…à¤¸à¥à¤ªà¤¤à¤¾à¤² à¤¶à¥‡à¤¯à¤°à¤¿à¤‚à¤—', 'à¤Ÿà¥€à¤•à¤¾ à¤‡à¤¤à¤¿à¤¹à¤¾à¤¸'], create: 'à¤®à¥‡à¤°à¤¾ à¤à¤¬à¥€à¤à¤šà¤ à¤†à¤ˆà¤¡à¥€ à¤¬à¤¨à¤¾à¤à¤‚', methodTitle: 'à¤¸à¤¤à¥à¤¯à¤¾à¤ªà¤¨ à¤¤à¤°à¥€à¤•à¤¾ à¤šà¥à¤¨à¥‡à¤‚', aadhaarTitle: 'à¤†à¤§à¤¾à¤° à¤¨à¤‚à¤¬à¤° à¤¦à¤°à¥à¤œ à¤•à¤°à¥‡à¤‚', mobileTitle: 'à¤®à¥‹à¤¬à¤¾à¤‡à¤² à¤¨à¤‚à¤¬à¤° à¤¦à¤°à¥à¤œ à¤•à¤°à¥‡à¤‚', otpTitle: 'à¤“à¤Ÿà¥€à¤ªà¥€ à¤¸à¤¤à¥à¤¯à¤¾à¤ªà¤¿à¤¤ à¤•à¤°à¥‡à¤‚', successTitle: 'à¤à¤¬à¥€à¤à¤šà¤ à¤†à¤ˆà¤¡à¥€ à¤¬à¤¨ à¤—à¤ˆ', successSubtitle: 'à¤†à¤ªà¤•à¤¾ à¤¹à¥‡à¤²à¥à¤¥ à¤…à¤•à¤¾à¤‰à¤‚à¤Ÿ à¤¤à¥ˆà¤¯à¤¾à¤° à¤¹à¥ˆà¥¤', viewCard: 'à¤à¤¬à¥€à¤à¤šà¤ à¤•à¤¾à¤°à¥à¤¡ à¤¦à¥‡à¤–à¥‡à¤‚', healthProfile: 'à¤¹à¥‡à¤²à¥à¤¥ à¤ªà¥à¤°à¥‹à¤«à¤¾à¤‡à¤²', linkedMobile: 'à¤²à¤¿à¤‚à¤•à¥à¤¡ à¤®à¥‹à¤¬à¤¾à¤‡à¤²', accountStatus: 'à¤–à¤¾à¤¤à¤¾ à¤¸à¥à¤¥à¤¿à¤¤à¤¿', activeVerified: 'à¤¸à¤•à¥à¤°à¤¿à¤¯ à¤”à¤° à¤¸à¤¤à¥à¤¯à¤¾à¤ªà¤¿à¤¤', reset: 'à¤‡à¤¸ à¤¡à¤¿à¤µà¤¾à¤‡à¤¸ à¤¸à¥‡ à¤à¤¬à¥€à¤à¤šà¤ à¤¡à¥‡à¤Ÿà¤¾ à¤¹à¤Ÿà¤¾à¤à¤‚', resetConfirm: 'à¤•à¥à¤¯à¤¾ à¤‡à¤¸ à¤¡à¤¿à¤µà¤¾à¤‡à¤¸ à¤¸à¥‡ à¤à¤¬à¥€à¤à¤šà¤ à¤•à¤¾à¤°à¥à¤¡ à¤¹à¤Ÿà¤¾à¤¨à¤¾ à¤¹à¥ˆ?', notSpecified: 'à¤‰à¤²à¥à¤²à¥‡à¤– à¤¨à¤¹à¥€à¤‚' },
  mr: { subtitle: 'à¤†à¤¯à¥à¤·à¥à¤®à¤¾à¤¨ à¤­à¤¾à¤°à¤¤ à¤¹à¥‡à¤²à¥à¤¥ à¤…à¤•à¤¾à¤‰à¤‚à¤Ÿ', hero: 'à¤­à¤¾à¤°à¤¤à¤­à¤° à¤¨à¥‹à¤‚à¤¦à¥€ à¤†à¤£à¤¿ à¤°à¥à¤—à¥à¤£à¤¾à¤²à¤¯ à¤µà¤¾à¤ªà¤°à¤¾à¤¸à¤¾à¤ à¥€ 14 à¤…à¤‚à¤•à¥€ à¤¡à¤¿à¤œà¤¿à¤Ÿà¤² à¤¹à¥‡à¤²à¥à¤¥ à¤†à¤¯à¤¡à¥€ à¤¤à¤¯à¤¾à¤° à¤•à¤°à¤¾.', benefitsTitle: 'à¤«à¤¾à¤¯à¤¦à¥‡', benefits: ['à¤¡à¤¿à¤œà¤¿à¤Ÿà¤² à¤¨à¥‹à¤‚à¤¦à¥€', 'à¤°à¥à¤—à¥à¤£à¤¾à¤²à¤¯ à¤¶à¥‡à¤…à¤°à¤¿à¤‚à¤—', 'à¤²à¤¸à¥€à¤•à¤°à¤£ à¤‡à¤¤à¤¿à¤¹à¤¾à¤¸'], create: 'à¤®à¤¾à¤à¥€ à¤à¤¬à¥€à¤à¤šà¤ à¤†à¤¯à¤¡à¥€ à¤¤à¤¯à¤¾à¤° à¤•à¤°à¤¾', methodTitle: 'à¤ªà¤¡à¤¤à¤¾à¤³à¤£à¥€ à¤ªà¤¦à¥à¤§à¤¤ à¤¨à¤¿à¤µà¤¡à¤¾', aadhaarTitle: 'à¤†à¤§à¤¾à¤° à¤•à¥à¤°à¤®à¤¾à¤‚à¤• à¤Ÿà¤¾à¤•à¤¾', mobileTitle: 'à¤®à¥‹à¤¬à¤¾à¤ˆà¤² à¤•à¥à¤°à¤®à¤¾à¤‚à¤• à¤Ÿà¤¾à¤•à¤¾', otpTitle: 'à¤“à¤Ÿà¥€à¤ªà¥€ à¤ªà¤¡à¤¤à¤¾à¤³à¤¾', successTitle: 'à¤à¤¬à¥€à¤à¤šà¤ à¤†à¤¯à¤¡à¥€ à¤¤à¤¯à¤¾à¤° à¤à¤¾à¤²à¥€', successSubtitle: 'à¤¤à¥à¤®à¤šà¥‡ à¤¹à¥‡à¤²à¥à¤¥ à¤…à¤•à¤¾à¤‰à¤‚à¤Ÿ à¤¤à¤¯à¤¾à¤° à¤†à¤¹à¥‡.', viewCard: 'à¤à¤¬à¥€à¤à¤šà¤ à¤•à¤¾à¤°à¥à¤¡ à¤ªà¤¹à¤¾', healthProfile: 'à¤¹à¥‡à¤²à¥à¤¥ à¤ªà¥à¤°à¥‹à¤«à¤¾à¤‡à¤²', linkedMobile: 'à¤œà¥‹à¤¡à¤²à¥‡à¤²à¤¾ à¤®à¥‹à¤¬à¤¾à¤‡à¤²', accountStatus: 'à¤–à¤¾à¤¤à¥‡ à¤¸à¥à¤¥à¤¿à¤¤à¥€', activeVerified: 'à¤¸à¤•à¥à¤°à¤¿à¤¯ à¤†à¤£à¤¿ à¤ªà¤¡à¤¤à¤¾à¤³à¤²à¥‡à¤²à¥‡', reset: 'à¤¯à¤¾ à¤¡à¤¿à¤µà¥à¤¹à¤¾à¤‡à¤¸à¤µà¤°à¥€à¤² à¤à¤¬à¥€à¤à¤šà¤ à¤¡à¥‡à¤Ÿà¤¾ à¤¹à¤Ÿà¤µà¤¾', resetConfirm: 'à¤¯à¤¾ à¤¡à¤¿à¤µà¥à¤¹à¤¾à¤‡à¤¸à¤µà¤°à¥‚à¤¨ à¤à¤¬à¥€à¤à¤šà¤ à¤•à¤¾à¤°à¥à¤¡ à¤¹à¤Ÿà¤µà¤¾à¤¯à¤šà¥‡?', notSpecified: 'à¤‰à¤²à¥à¤²à¥‡à¤– à¤¨à¤¾à¤¹à¥€' },
  bn: { subtitle: 'à¦†à¦¯à¦¼à§à¦·à§à¦®à¦¾à¦¨ à¦­à¦¾à¦°à¦¤ à¦¹à§‡à¦²à¦¥ à¦…à§à¦¯à¦¾à¦•à¦¾à¦‰à¦¨à§à¦Ÿ', hero: 'à¦­à¦¾à¦°à¦¤à¦œà§à§œà§‡ à¦°à§‡à¦•à¦°à§à¦¡ à¦“ à¦¹à¦¾à¦¸à¦ªà¦¾à¦¤à¦¾à¦² à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦°à§‡à¦° à¦œà¦¨à§à¦¯ à§§à§ª à¦…à¦™à§à¦•à§‡à¦° à¦¡à¦¿à¦œà¦¿à¦Ÿà¦¾à¦² à¦¹à§‡à¦²à¦¥ à¦†à¦‡à¦¡à¦¿ à¦¤à§ˆà¦°à¦¿ à¦•à¦°à§à¦¨à¥¤', benefitsTitle: 'à¦‰à¦ªà¦•à¦¾à¦°à¦¿à¦¤à¦¾', benefits: ['à¦¡à¦¿à¦œà¦¿à¦Ÿà¦¾à¦² à¦°à§‡à¦•à¦°à§à¦¡', 'à¦¹à¦¾à¦¸à¦ªà¦¾à¦¤à¦¾à¦² à¦¶à§‡à§Ÿà¦¾à¦°', 'à¦Ÿà¦¿à¦•à¦¾ à¦‡à¦¤à¦¿à¦¹à¦¾à¦¸'], create: 'à¦†à¦®à¦¾à¦° à¦à¦¬à¦¿à¦à¦‡à¦šà¦ à¦†à¦‡à¦¡à¦¿ à¦¤à§ˆà¦°à¦¿ à¦•à¦°à§à¦¨', methodTitle: 'à¦¯à¦¾à¦šà¦¾à¦‡ à¦ªà¦¦à§à¦§à¦¤à¦¿ à¦¬à§‡à¦›à§‡ à¦¨à¦¿à¦¨', aadhaarTitle: 'à¦†à¦§à¦¾à¦° à¦¨à¦®à§à¦¬à¦° à¦²à¦¿à¦–à§à¦¨', mobileTitle: 'à¦®à§‹à¦¬à¦¾à¦‡à¦² à¦¨à¦®à§à¦¬à¦° à¦²à¦¿à¦–à§à¦¨', otpTitle: 'à¦“à¦Ÿà¦¿à¦ªà¦¿ à¦¯à¦¾à¦šà¦¾à¦‡ à¦•à¦°à§à¦¨', successTitle: 'à¦à¦¬à¦¿à¦à¦‡à¦šà¦ à¦†à¦‡à¦¡à¦¿ à¦¤à§ˆà¦°à¦¿ à¦¹à§Ÿà§‡à¦›à§‡', successSubtitle: 'à¦†à¦ªà¦¨à¦¾à¦° à¦¹à§‡à¦²à¦¥ à¦…à§à¦¯à¦¾à¦•à¦¾à¦‰à¦¨à§à¦Ÿ à¦ªà§à¦°à¦¸à§à¦¤à§à¦¤à¥¤', viewCard: 'à¦à¦¬à¦¿à¦à¦‡à¦šà¦ à¦•à¦¾à¦°à§à¦¡ à¦¦à§‡à¦–à§à¦¨', healthProfile: 'à¦¹à§‡à¦²à¦¥ à¦ªà§à¦°à§‹à¦«à¦¾à¦‡à¦²', linkedMobile: 'à¦²à¦¿à¦™à§à¦•à¦¡ à¦®à§‹à¦¬à¦¾à¦‡à¦²', accountStatus: 'à¦…à§à¦¯à¦¾à¦•à¦¾à¦‰à¦¨à§à¦Ÿ à¦…à¦¬à¦¸à§à¦¥à¦¾', activeVerified: 'à¦¸à¦•à§à¦°à¦¿à§Ÿ à¦“ à¦¯à¦¾à¦šà¦¾à¦‡à¦•à§ƒà¦¤', reset: 'à¦à¦‡ à¦¡à¦¿à¦­à¦¾à¦‡à¦¸ à¦¥à§‡à¦•à§‡ à¦à¦¬à¦¿à¦à¦‡à¦šà¦ à¦¡à§‡à¦Ÿà¦¾ à¦®à§à¦›à§à¦¨', resetConfirm: 'à¦à¦‡ à¦¡à¦¿à¦­à¦¾à¦‡à¦¸ à¦¥à§‡à¦•à§‡ à¦à¦¬à¦¿à¦à¦‡à¦šà¦ à¦•à¦¾à¦°à§à¦¡ à¦®à§à¦›à¦¬à§‡à¦¨?', notSpecified: 'à¦‰à¦²à§à¦²à§‡à¦– à¦¨à§‡à¦‡' },
  te: { subtitle: 'à°†à°¯à±à°·à±à°®à°¾à°¨à± à°­à°¾à°°à°¤à± à°¹à±†à°²à±à°¤à± à°…à°•à±Œà°‚à°Ÿà±', hero: 'à°­à°¾à°°à°¤à°µà±à°¯à°¾à°ªà±à°¤à°‚à°—à°¾ à°°à°¿à°•à°¾à°°à±à°¡à±à°²à± à°®à°°à°¿à°¯à± à°†à°¸à±à°ªà°¤à±à°°à°¿ à°‰à°ªà°¯à±‹à°—à°‚ à°•à±‹à°¸à°‚ 14 à°…à°‚à°•à±†à°² à°¡à°¿à°œà°¿à°Ÿà°²à± à°¹à±†à°²à±à°¤à± à°à°¡à°¿ à°¸à±ƒà°·à±à°Ÿà°¿à°‚à°šà°‚à°¡à°¿.', benefitsTitle: 'à°ªà±à°°à°¯à±‹à°œà°¨à°¾à°²à±', benefits: ['à°¡à°¿à°œà°¿à°Ÿà°²à± à°°à°¿à°•à°¾à°°à±à°¡à±à°²à±', 'à°†à°¸à±à°ªà°¤à±à°°à°¿ à°·à±‡à°°à±', 'à°Ÿà±€à°•à°¾ à°šà°°à°¿à°¤à±à°°'], create: 'à°¨à°¾ à°à°¬à±€à°¹à±†à°šà±à° à°à°¡à°¿ à°¸à±ƒà°·à±à°Ÿà°¿à°‚à°šà°‚à°¡à°¿', methodTitle: 'à°§à±ƒà°µà±€à°•à°°à°£ à°µà°¿à°§à°¾à°¨à°‚ à°Žà°‚à°šà±à°•à±‹à°‚à°¡à°¿', aadhaarTitle: 'à°†à°§à°¾à°°à± à°¨à°‚à°¬à°°à± à°¨à°®à±‹à°¦à± à°šà±‡à°¯à°‚à°¡à°¿', mobileTitle: 'à°®à±Šà°¬à±ˆà°²à± à°¨à°‚à°¬à°°à± à°¨à°®à±‹à°¦à± à°šà±‡à°¯à°‚à°¡à°¿', otpTitle: 'à°“à°Ÿà±€à°ªà±€ à°§à±ƒà°µà±€à°•à°°à°¿à°‚à°šà°‚à°¡à°¿', successTitle: 'à°à°¬à±€à°¹à±†à°šà±à° à°à°¡à°¿ à°¸à°¿à°¦à±à°§à°®à±ˆà°‚à°¦à°¿', successSubtitle: 'à°®à±€ à°¹à±†à°²à±à°¤à± à°…à°•à±Œà°‚à°Ÿà± à°¸à°¿à°¦à±à°§à°‚à°—à°¾ à°‰à°‚à°¦à°¿.', viewCard: 'à°à°¬à±€à°¹à±†à°šà±à° à°•à°¾à°°à±à°¡à± à°šà±‚à°¡à°‚à°¡à°¿', healthProfile: 'à°¹à±†à°²à±à°¤à± à°ªà±à°°à±Šà°«à±ˆà°²à±', linkedMobile: 'à°²à°¿à°‚à°•à± à°šà±‡à°¸à°¿à°¨ à°®à±Šà°¬à±ˆà°²à±', accountStatus: 'à°–à°¾à°¤à°¾ à°¸à±à°¥à°¿à°¤à°¿', activeVerified: 'à°¸à°•à±à°°à°¿à°¯à°‚ à°®à°°à°¿à°¯à± à°§à±ƒà°µà±€à°•à°°à°¿à°¤à°‚', reset: 'à°ˆ à°ªà°°à°¿à°•à°°à°‚ à°¨à±à°‚à°šà°¿ à°à°¬à±€à°¹à±†à°šà±à° à°¡à±‡à°Ÿà°¾ à°¤à±Šà°²à°—à°¿à°‚à°šà°‚à°¡à°¿', resetConfirm: 'à°ˆ à°ªà°°à°¿à°•à°°à°‚ à°¨à±à°‚à°šà°¿ à°à°¬à±€à°¹à±†à°šà±à° à°•à°¾à°°à±à°¡à± à°¤à±Šà°²à°—à°¿à°‚à°šà°¾à°²à°¾?', notSpecified: 'à°¸à±à°ªà°·à±à°Ÿà±€à°•à°°à°£ à°²à±‡à°¦à±' },
  ta: { subtitle: 'à®†à®¯à¯à®·à¯à®®à®¾à®©à¯ à®ªà®¾à®°à®¤à¯ à®¹à¯†à®²à¯à®¤à¯ à®…à®•à¯à®•à®µà¯à®£à¯à®Ÿà¯', hero: 'à®‡à®¨à¯à®¤à®¿à®¯à®¾ à®®à¯à®´à¯à®µà®¤à¯à®®à¯ à®ªà®¤à®¿à®µà¯à®•à®³à¯ à®®à®±à¯à®±à¯à®®à¯ à®®à®°à¯à®¤à¯à®¤à¯à®µà®®à®©à¯ˆ à®ªà®¯à®©à¯à®ªà®¾à®Ÿà¯à®Ÿà¯à®•à¯à®•à¯ 14 à®‡à®²à®•à¯à®• à®Ÿà®¿à®œà®¿à®Ÿà¯à®Ÿà®²à¯ à®¹à¯†à®²à¯à®¤à¯ à®à®Ÿà®¿ à®‰à®°à¯à®µà®¾à®•à¯à®•à¯à®™à¯à®•à®³à¯.', benefitsTitle: 'à®¨à®©à¯à®®à¯ˆà®•à®³à¯', benefits: ['à®Ÿà®¿à®œà®¿à®Ÿà¯à®Ÿà®²à¯ à®ªà®¤à®¿à®µà¯', 'à®®à®°à¯à®¤à¯à®¤à¯à®µà®®à®©à¯ˆ à®ªà®•à®¿à®°à¯à®µà¯', 'à®¤à®Ÿà¯à®ªà¯à®ªà¯‚à®šà®¿ à®µà®°à®²à®¾à®±à¯'], create: 'à®Žà®©à¯ à®à®ªà®¿à®¹à¯†à®šà¯à® à®à®Ÿà®¿à®¯à¯ˆ à®‰à®°à¯à®µà®¾à®•à¯à®•à¯', methodTitle: 'à®šà®°à®¿à®ªà®¾à®°à¯à®ªà¯à®ªà¯ à®®à¯à®±à¯ˆà®¯à¯ˆ à®¤à¯‡à®°à¯à®µà¯ à®šà¯†à®¯à¯à®¯à¯à®™à¯à®•à®³à¯', aadhaarTitle: 'à®†à®¤à®¾à®°à¯ à®Žà®£à¯à®£à¯ˆ à®‰à®³à¯à®³à®¿à®Ÿà¯à®™à¯à®•à®³à¯', mobileTitle: 'à®®à¯Šà®ªà¯ˆà®²à¯ à®Žà®£à¯à®£à¯ˆ à®‰à®³à¯à®³à®¿à®Ÿà¯à®™à¯à®•à®³à¯', otpTitle: 'à®“à®Ÿà®¿à®ªà®¿ à®šà®°à®¿à®ªà®¾à®°à¯à®•à¯à®•à®µà¯à®®à¯', successTitle: 'à®à®ªà®¿à®¹à¯†à®šà¯à® à®à®Ÿà®¿ à®‰à®°à¯à®µà®¾à®©à®¤à¯', successSubtitle: 'à®‰à®™à¯à®•à®³à¯ à®¹à¯†à®²à¯à®¤à¯ à®…à®•à¯à®•à®µà¯à®£à¯à®Ÿà¯ à®¤à®¯à®¾à®°à®¾à®• à®‰à®³à¯à®³à®¤à¯.', viewCard: 'à®à®ªà®¿à®¹à¯†à®šà¯à® à®•à®¾à®°à¯à®Ÿà¯ˆà®ªà¯ à®ªà®¾à®°à¯à®™à¯à®•à®³à¯', healthProfile: 'à®¹à¯†à®²à¯à®¤à¯ à®ªà¯à®°à¯Šà®ƒà®ªà¯ˆà®²à¯', linkedMobile: 'à®‡à®£à¯ˆà®¨à¯à®¤ à®®à¯Šà®ªà¯ˆà®²à¯', accountStatus: 'à®•à®£à®•à¯à®•à¯ à®¨à®¿à®²à¯ˆ', activeVerified: 'à®šà¯†à®¯à®²à®¿à®²à¯ à®®à®±à¯à®±à¯à®®à¯ à®šà®°à®¿à®ªà®¾à®°à¯à®•à¯à®•à®ªà¯à®ªà®Ÿà¯à®Ÿà®¤à¯', reset: 'à®‡à®¨à¯à®¤ à®šà®¾à®¤à®©à®¤à¯à®¤à®¿à®²à®¿à®°à¯à®¨à¯à®¤à¯ à®à®ªà®¿à®¹à¯†à®šà¯à® à®¤à®°à®µà¯ˆ à®¨à¯€à®•à¯à®•à¯', resetConfirm: 'à®‡à®¨à¯à®¤ à®šà®¾à®¤à®©à®¤à¯à®¤à®¿à®²à®¿à®°à¯à®¨à¯à®¤à¯ à®à®ªà®¿à®¹à¯†à®šà¯à® à®•à®¾à®°à¯à®Ÿà¯ˆ à®¨à¯€à®•à¯à®•à®µà®¾?', notSpecified: 'à®•à¯à®±à®¿à®ªà¯à®ªà®¿à®Ÿà®ªà¯à®ªà®Ÿà®µà®¿à®²à¯à®²à¯ˆ' },
  kn: { subtitle: 'à²†à²¯à³à²·à³à²®à²¾à²¨à³ à²­à²¾à²°à²¤à³ à²¹à³†à²²à³à²¤à³ à²…à²•à³Œà²‚à²Ÿà³', hero: 'à²­à²¾à²°à²¤à²¦à²¾à²¦à³à²¯à²‚à²¤ à²¦à²¾à²–à²²à³†à²—à²³à³ à²®à²¤à³à²¤à³ à²†à²¸à³à²ªà²¤à³à²°à³† à²¬à²³à²•à³†à²—à³† 14 à²…à²‚à²•à³†à²¯ à²¡à²¿à²œà²¿à²Ÿà²²à³ à²¹à³†à²²à³à²¤à³ à²à²¡à²¿ à²°à²šà²¿à²¸à²¿.', benefitsTitle: 'à²²à²¾à²­à²—à²³à³', benefits: ['à²¡à²¿à²œà²¿à²Ÿà²²à³ à²¦à²¾à²–à²²à³†', 'à²†à²¸à³à²ªà²¤à³à²°à³† à²¹à²‚à²šà²¿à²•à³†', 'à²²à²¸à²¿à²•à³† à²‡à²¤à²¿à²¹à²¾à²¸'], create: 'à²¨à²¨à³à²¨ à²Žà²¬à²¿à²Žà²šà³à²Ž à²à²¡à²¿ à²°à²šà²¿à²¸à²¿', methodTitle: 'à²ªà²°à²¿à²¶à³€à²²à²¨à²¾ à²µà²¿à²§à²¾à²¨ à²†à²¯à³à²•à³† à²®à²¾à²¡à²¿', aadhaarTitle: 'à²†à²§à²¾à²°à³ à²¸à²‚à²–à³à²¯à³† à²¨à²®à³‚à²¦à²¿à²¸à²¿', mobileTitle: 'à²®à³Šà²¬à³ˆà²²à³ à²¸à²‚à²–à³à²¯à³† à²¨à²®à³‚à²¦à²¿à²¸à²¿', otpTitle: 'à²’à²Ÿà²¿à²ªà²¿ à²ªà²°à²¿à²¶à³€à²²à²¿à²¸à²¿', successTitle: 'à²Žà²¬à²¿à²Žà²šà³à²Ž à²à²¡à²¿ à²°à²šà²¿à²¸à²²à²¾à²—à²¿à²¦à³†', successSubtitle: 'à²¨à²¿à²®à³à²® à²¹à³†à²²à³à²¤à³ à²…à²•à³Œà²‚à²Ÿà³ à²¸à²¿à²¦à³à²§à²µà²¾à²—à²¿à²¦à³†.', viewCard: 'à²Žà²¬à²¿à²Žà²šà³à²Ž à²•à²¾à²°à³à²¡à³ à²¨à³‹à²¡à²¿', healthProfile: 'à²¹à³†à²²à³à²¤à³ à²ªà³à²°à³Šà²«à³ˆà²²à³', linkedMobile: 'à²²à²¿à²‚à²•à³ à²®à³Šà²¬à³ˆà²²à³', accountStatus: 'à²–à²¾à²¤à³† à²¸à³à²¥à²¿à²¤à²¿', activeVerified: 'à²¸à²•à³à²°à²¿à²¯ à²®à²¤à³à²¤à³ à²ªà²°à²¿à²¶à³€à²²à²¿à²¤', reset: 'à²ˆ à²¸à²¾à²§à²¨à²¦à²¿à²‚à²¦ à²Žà²¬à²¿à²Žà²šà³à²Ž à²¡à³‡à²Ÿà²¾ à²¤à³†à²—à³†à²¦à³à²¹à²¾à²•à²¿', resetConfirm: 'à²ˆ à²¸à²¾à²§à²¨à²¦à²¿à²‚à²¦ à²Žà²¬à²¿à²Žà²šà³à²Ž à²•à²¾à²°à³à²¡à³ à²¤à³†à²—à³†à²¦à³à²¹à²¾à²•à²¬à³‡à²•à³‡?', notSpecified: 'à²‰à²²à³à²²à³‡à²– à²‡à²²à³à²²' },
  gu: { subtitle: 'àª†àª¯à«àª·à«àª®àª¾àª¨ àª­àª¾àª°àª¤ àª¹à«‡àª²à«àª¥ àªàª•àª¾àª‰àª¨à«àªŸ', hero: 'àª­àª¾àª°àª¤àª­àª°àª®àª¾àª‚ àª°à«‡àª•à«‹àª°à«àª¡ àª…àª¨à«‡ àª¹à«‹àª¸à«àªªàª¿àªŸàª² àª‰àªªàª¯à«‹àª— àª®àª¾àªŸà«‡ 14 àª…àª‚àª•àª¨à«€ àª¡àª¿àªœàª¿àªŸàª² àª¹à«‡àª²à«àª¥ àª†àªˆàª¡à«€ àª¬àª¨àª¾àªµà«‹.', benefitsTitle: 'àª²àª¾àª­', benefits: ['àª¡àª¿àªœàª¿àªŸàª² àª°à«‡àª•à«‹àª°à«àª¡', 'àª¹à«‹àª¸à«àªªàª¿àªŸàª² àª¶à«‡àª°', 'àªŸà«€àª•àª¾ àª‡àª¤àª¿àª¹àª¾àª¸'], create: 'àª®àª¾àª°à«€ àªàª¬à«€àªàªšàª àª†àªˆàª¡à«€ àª¬àª¨àª¾àªµà«‹', methodTitle: 'àªšàª•àª¾àª¸àª£à«€ àª°à«€àª¤ àªªàª¸àª‚àª¦ àª•àª°à«‹', aadhaarTitle: 'àª†àª§àª¾àª° àª¨àª‚àª¬àª° àª¦àª¾àª–àª² àª•àª°à«‹', mobileTitle: 'àª®à«‹àª¬àª¾àª‡àª² àª¨àª‚àª¬àª° àª¦àª¾àª–àª² àª•àª°à«‹', otpTitle: 'àª“àªŸà«€àªªà«€ àªšàª•àª¾àª¸à«‹', successTitle: 'àªàª¬à«€àªàªšàª àª†àªˆàª¡à«€ àª¬àª¨à«€ àª—àªˆ', successSubtitle: 'àª¤àª®àª¾àª°à«àª‚ àª¹à«‡àª²à«àª¥ àªàª•àª¾àª‰àª¨à«àªŸ àª¤à«ˆàª¯àª¾àª° àª›à«‡.', viewCard: 'àªàª¬à«€àªàªšàª àª•àª¾àª°à«àª¡ àªœà«àª“', healthProfile: 'àª¹à«‡àª²à«àª¥ àªªà«àª°à«‹àª«àª¾àª‡àª²', linkedMobile: 'àª²àª¿àª‚àª• àª®à«‹àª¬àª¾àª‡àª²', accountStatus: 'àªàª•àª¾àª‰àª¨à«àªŸ àª¸à«àª¥àª¿àª¤àª¿', activeVerified: 'àª¸àª•à«àª°àª¿àª¯ àª…àª¨à«‡ àªšàª•àª¾àª¸àª¾àª¯à«‡àª²', reset: 'àª† àª‰àªªàª•àª°àª£ àªªàª°àª¥à«€ àªàª¬à«€àªàªšàª àª¡à«‡àªŸàª¾ àª¦à«‚àª° àª•àª°à«‹', resetConfirm: 'àª† àª‰àªªàª•àª°àª£ àªªàª°àª¥à«€ àªàª¬à«€àªàªšàª àª•àª¾àª°à«àª¡ àª¦à«‚àª° àª•àª°àª¶à«‹?', notSpecified: 'àª‰àª²à«àª²à«‡àª– àª¨àª¥à«€' },
  ml: { subtitle: 'à´†à´¯àµà´·àµà´®à´¾àµ» à´­à´¾à´°à´¤àµ à´¹àµ†àµ½à´¤àµà´¤àµ à´…à´•àµà´•àµ—à´£àµà´Ÿàµ', hero: 'à´‡à´¨àµà´¤àµà´¯ à´®àµà´´àµà´µàµ» à´°àµ‡à´–à´•à´³àµà´‚ à´†à´¶àµà´ªà´¤àµà´°à´¿ à´‰à´ªà´¯àµ‹à´—à´¤àµà´¤à´¿à´¨àµà´‚ 14 à´…à´•àµà´• à´¡à´¿à´œà´¿à´±àµà´±àµ½ à´¹àµ†àµ½à´¤àµà´¤àµ à´à´¡à´¿ à´¸àµƒà´·àµà´Ÿà´¿à´•àµà´•àµ‚.', benefitsTitle: 'à´²à´¾à´­à´™àµà´™àµ¾', benefits: ['à´¡à´¿à´œà´¿à´±àµà´±àµ½ à´°àµ‡à´–', 'à´†à´¶àµà´ªà´¤àµà´°à´¿ à´ªà´™àµà´•à´¿à´Ÿàµ½', 'à´µà´¾à´•àµà´¸à´¿àµ» à´šà´°à´¿à´¤àµà´°à´‚'], create: 'à´Žà´¨àµà´±àµ† à´Žà´¬à´¿à´Žà´šàµà´šàµà´Ž à´à´¡à´¿ à´¸àµƒà´·àµà´Ÿà´¿à´•àµà´•àµà´•', methodTitle: 'à´ªà´°à´¿à´¶àµ‹à´§à´¨ à´°àµ€à´¤à´¿ à´¤à´¿à´°à´žàµà´žàµ†à´Ÿàµà´•àµà´•àµà´•', aadhaarTitle: 'à´†à´§à´¾àµ¼ à´¨à´®àµà´ªàµ¼ à´¨àµ½à´•àµà´•', mobileTitle: 'à´®àµŠà´¬àµˆàµ½ à´¨à´®àµà´ªàµ¼ à´¨àµ½à´•àµà´•', otpTitle: 'à´’à´Ÿà´¿à´ªà´¿ à´ªà´°à´¿à´¶àµ‹à´§à´¿à´•àµà´•àµà´•', successTitle: 'à´Žà´¬à´¿à´Žà´šàµà´šàµà´Ž à´à´¡à´¿ à´¸àµƒà´·àµà´Ÿà´¿à´šàµà´šàµ', successSubtitle: 'à´¨à´¿à´™àµà´™à´³àµà´Ÿàµ† à´¹àµ†àµ½à´¤àµà´¤àµ à´…à´•àµà´•àµ—à´£àµà´Ÿàµ à´¤à´¯àµà´¯à´¾à´±à´¾à´¯à´¿.', viewCard: 'à´Žà´¬à´¿à´Žà´šàµà´šàµà´Ž à´•à´¾àµ¼à´¡àµ à´•à´¾à´£àµà´•', healthProfile: 'à´¹àµ†àµ½à´¤àµà´¤àµ à´ªàµà´°àµŠà´«àµˆàµ½', linkedMobile: 'à´¬à´¨àµà´§à´¿à´ªàµà´ªà´¿à´šàµà´š à´®àµŠà´¬àµˆàµ½', accountStatus: 'à´…à´•àµà´•àµ—à´£àµà´Ÿàµ à´¨à´¿à´²', activeVerified: 'à´¸à´œàµ€à´µà´µàµà´‚ à´ªà´°à´¿à´¶àµ‹à´§à´¿à´šàµà´šà´¤àµà´‚', reset: 'à´ˆ à´‰à´ªà´•à´°à´£à´¤àµà´¤à´¿àµ½ à´¨à´¿à´¨àµà´¨àµ à´Žà´¬à´¿à´Žà´šàµà´šàµà´Ž à´¡à´¾à´±àµà´± à´¨àµ€à´•àµà´•àµà´•', resetConfirm: 'à´ˆ à´‰à´ªà´•à´°à´£à´¤àµà´¤à´¿àµ½ à´¨à´¿à´¨àµà´¨àµ à´Žà´¬à´¿à´Žà´šàµà´šàµà´Ž à´•à´¾àµ¼à´¡àµ à´¨àµ€à´•àµà´•à´£à´®àµ‹?', notSpecified: 'à´µàµà´¯à´•àµà´¤à´®à´²àµà´²' },
  pa: { subtitle: 'à¨†à¨¯à©à¨¸à¨¼à¨®à¨¾à¨¨ à¨­à¨¾à¨°à¨¤ à¨¹à©ˆà¨²à¨¥ à¨…à¨•à¨¾à¨Šà¨‚à¨Ÿ', hero: 'à¨­à¨¾à¨°à¨¤ à¨­à¨° à¨µà¨¿à©±à¨š à¨°à¨¿à¨•à¨¾à¨°à¨¡ à¨…à¨¤à©‡ à¨¹à¨¸à¨ªà¨¤à¨¾à¨² à¨µà¨°à¨¤à©‹à¨‚ à¨²à¨ˆ 14 à¨…à©°à¨•à¨¾à¨‚ à¨¦à©€ à¨¡à¨¿à¨œà¨¼à¨¿à¨Ÿà¨² à¨¹à©ˆà¨²à¨¥ à¨†à¨ˆà¨¡à©€ à¨¬à¨£à¨¾à¨“à¥¤', benefitsTitle: 'à¨«à¨¾à¨‡à¨¦à©‡', benefits: ['à¨¡à¨¿à¨œà¨¼à¨¿à¨Ÿà¨² à¨°à¨¿à¨•à¨¾à¨°à¨¡', 'à¨¹à¨¸à¨ªà¨¤à¨¾à¨² à¨¸à¨¾à¨‚à¨à¨¾', 'à¨Ÿà©€à¨•à¨¾ à¨‡à¨¤à¨¿à¨¹à¨¾à¨¸'], create: 'à¨®à©‡à¨°à©€ à¨à¨¬à©€à¨à¨šà¨ à¨†à¨ˆà¨¡à©€ à¨¬à¨£à¨¾à¨“', methodTitle: 'à¨¤à¨¸à¨¦à©€à¨• à¨¤à¨°à©€à¨•à¨¾ à¨šà©à¨£à©‹', aadhaarTitle: 'à¨†à¨§à¨¾à¨° à¨¨à©°à¨¬à¨° à¨¦à¨°à¨œ à¨•à¨°à©‹', mobileTitle: 'à¨®à©‹à¨¬à¨¾à¨ˆà¨² à¨¨à©°à¨¬à¨° à¨¦à¨°à¨œ à¨•à¨°à©‹', otpTitle: 'à¨“à¨Ÿà©€à¨ªà©€ à¨¤à¨¸à¨¦à©€à¨• à¨•à¨°à©‹', successTitle: 'à¨à¨¬à©€à¨à¨šà¨ à¨†à¨ˆà¨¡à©€ à¨¬à¨£ à¨—à¨ˆ', successSubtitle: 'à¨¤à©à¨¹à¨¾à¨¡à¨¾ à¨¹à©ˆà¨²à¨¥ à¨…à¨•à¨¾à¨Šà¨‚à¨Ÿ à¨¤à¨¿à¨†à¨° à¨¹à©ˆà¥¤', viewCard: 'à¨à¨¬à©€à¨à¨šà¨ à¨•à¨¾à¨°à¨¡ à¨µà©‡à¨–à©‹', healthProfile: 'à¨¹à©ˆà¨²à¨¥ à¨ªà©à¨°à©‹à¨«à¨¼à¨¾à¨ˆà¨²', linkedMobile: 'à¨²à¨¿à©°à¨• à¨®à©‹à¨¬à¨¾à¨ˆà¨²', accountStatus: 'à¨–à¨¾à¨¤à¨¾ à¨¸à¨¥à¨¿à¨¤à©€', activeVerified: 'à¨¸à¨°à¨—à¨°à¨® à¨…à¨¤à©‡ à¨¤à¨¸à¨¦à©€à¨• à¨•à©€à¨¤à¨¾', reset: 'à¨‡à¨¸ à¨¡à¨¿à¨µà¨¾à¨ˆà¨¸ à¨¤à©‹à¨‚ à¨à¨¬à©€à¨à¨šà¨ à¨¡à¨¾à¨Ÿà¨¾ à¨¹à¨Ÿà¨¾à¨“', resetConfirm: 'à¨•à©€ à¨‡à¨¸ à¨¡à¨¿à¨µà¨¾à¨ˆà¨¸ à¨¤à©‹à¨‚ à¨à¨¬à©€à¨à¨šà¨ à¨•à¨¾à¨°à¨¡ à¨¹à¨Ÿà¨¾à¨‰à¨£à¨¾ à¨¹à©ˆ?', notSpecified: 'à¨‰à¨²à©‡à¨– à¨¨à¨¹à©€à¨‚' },
  or: { subtitle: 'à¬†à­Ÿà­à¬·à­à¬®à¬¾à¬¨ à¬­à¬¾à¬°à¬¤ à¬¹à­‡à¬²à­à¬¥ à¬†à¬•à¬¾à¬‰à¬£à­à¬Ÿ', hero: 'à¬­à¬¾à¬°à¬¤ à¬œà­à¬¡à¬¼à¬¿ à¬°à­‡à¬•à¬°à­à¬¡ à¬“ à¬¹à¬¸à­à¬ªà¬¿à¬Ÿà¬¾à¬² à¬¬à­à­Ÿà¬¬à¬¹à¬¾à¬° à¬ªà¬¾à¬‡à¬ 14 à¬…à¬™à­à¬•à¬° à¬¡à¬¿à¬œà¬¿à¬Ÿà¬¾à¬² à¬¹à­‡à¬²à­à¬¥ à¬†à¬‡à¬¡à¬¿ à¬¤à¬¿à¬†à¬°à¬¿ à¬•à¬°à¬¨à­à¬¤à­à¥¤', benefitsTitle: 'à¬²à¬¾à¬­', benefits: ['à¬¡à¬¿à¬œà¬¿à¬Ÿà¬¾à¬² à¬°à­‡à¬•à¬°à­à¬¡', 'à¬¹à¬¸à­à¬ªà¬¿à¬Ÿà¬¾à¬² à¬¸à­‡à­Ÿà¬¾à¬°', 'à¬Ÿà¬¿à¬•à¬¾ à¬‡à¬¤à¬¿à¬¹à¬¾à¬¸'], create: 'à¬®à­‹à¬° à¬à¬¬à¬¿à¬à¬šà¬ à¬†à¬‡à¬¡à¬¿ à¬¤à¬¿à¬†à¬°à¬¿ à¬•à¬°à¬¨à­à¬¤à­', methodTitle: 'à¬¸à¬¤à­à­Ÿà¬¾à¬ªà¬¨ à¬ªà¬¦à­à¬§à¬¤à¬¿ à¬¬à¬¾à¬›à¬¨à­à¬¤à­', aadhaarTitle: 'à¬†à¬§à¬¾à¬° à¬¨à¬®à­à¬¬à¬° à¬¦à¬¿à¬…à¬¨à­à¬¤à­', mobileTitle: 'à¬®à­‹à¬¬à¬¾à¬‡à¬² à¬¨à¬®à­à¬¬à¬° à¬¦à¬¿à¬…à¬¨à­à¬¤à­', otpTitle: 'à¬“à¬Ÿà¬¿à¬ªà¬¿ à¬¸à¬¤à­à­Ÿà¬¾à¬ªà¬¨ à¬•à¬°à¬¨à­à¬¤à­', successTitle: 'à¬à¬¬à¬¿à¬à¬šà¬ à¬†à¬‡à¬¡à¬¿ à¬¤à¬¿à¬†à¬°à¬¿ à¬¹à­‡à¬²à¬¾', successSubtitle: 'à¬†à¬ªà¬£à¬™à­à¬• à¬¹à­‡à¬²à­à¬¥ à¬†à¬•à¬¾à¬‰à¬£à­à¬Ÿ à¬ªà­à¬°à¬¸à­à¬¤à­à¬¤à¥¤', viewCard: 'à¬à¬¬à¬¿à¬à¬šà¬ à¬•à¬¾à¬°à­à¬¡ à¬¦à­‡à¬–à¬¨à­à¬¤à­', healthProfile: 'à¬¹à­‡à¬²à­à¬¥ à¬ªà­à¬°à­‹à¬«à¬¾à¬‡à¬²', linkedMobile: 'à¬²à¬¿à¬™à­à¬• à¬®à­‹à¬¬à¬¾à¬‡à¬²', accountStatus: 'à¬–à¬¾à¬¤à¬¾ à¬…à¬¬à¬¸à­à¬¥à¬¾', activeVerified: 'à¬¸à¬•à­à¬°à¬¿à­Ÿ à¬“ à¬¸à¬¤à­à­Ÿà¬¾à¬ªà¬¿à¬¤', reset: 'à¬à¬¹à¬¿ à¬¡à¬¿à¬­à¬¾à¬‡à¬¸à¬°à­ à¬à¬¬à¬¿à¬à¬šà¬ à¬¤à¬¥à­à­Ÿ à¬¹à¬Ÿà¬¾à¬¨à­à¬¤à­', resetConfirm: 'à¬à¬¹à¬¿ à¬¡à¬¿à¬­à¬¾à¬‡à¬¸à¬°à­ à¬à¬¬à¬¿à¬à¬šà¬ à¬•à¬¾à¬°à­à¬¡ à¬¹à¬Ÿà¬¾à¬‡à¬¬à­‡ à¬•à¬¿?', notSpecified: 'à¬‰à¬²à­à¬²à­‡à¬– à¬¨à¬¾à¬¹à¬¿à¬' },
  as: { subtitle: 'à¦†à¦¯à¦¼à§à¦·à§à¦®à¦¾à¦¨ à¦­à¦¾à§°à¦¤ à¦¹à§‡à¦²à§à¦¥ à¦à¦•à¦¾à¦‰à¦£à§à¦Ÿ', hero: 'à¦­à¦¾à§°à¦¤à¦œà§à§°à¦¿ à§°à§‡à¦•à§°à§à¦¡ à¦†à§°à§ à¦¹à¦¸à§à¦ªà¦¿à¦¤à¦¾à¦² à¦¬à§à¦¯à§±à¦¹à¦¾à§°à§° à¦¬à¦¾à¦¬à§‡ à§§à§ª à¦¸à¦‚à¦–à§à¦¯à¦¾à§° à¦¡à¦¿à¦œà¦¿à¦Ÿà§‡à¦² à¦¹à§‡à¦²à§à¦¥ à¦†à¦‡à¦¡à¦¿ à¦¤à§ˆà¦¯à¦¼à¦¾à§° à¦•à§°à¦•à¥¤', benefitsTitle: 'à¦²à¦¾à¦­', benefits: ['à¦¡à¦¿à¦œà¦¿à¦Ÿà§‡à¦² à§°à§‡à¦•à§°à§à¦¡', 'à¦¹à¦¸à§à¦ªà¦¿à¦¤à¦¾à¦² à¦¶à§à¦¬à§‡à¦¯à¦¼à¦¾à§°', 'à¦Ÿà¦¿à¦•à¦¾ à¦‡à¦¤à¦¿à¦¹à¦¾à¦¸'], create: 'à¦®à§‹à§° à¦à¦¬à¦¿à¦à¦‡à¦šà¦ à¦†à¦‡à¦¡à¦¿ à¦¤à§ˆà¦¯à¦¼à¦¾à§° à¦•à§°à¦•', methodTitle: 'à¦¯à¦¾à¦šà¦¾à¦‡ à¦ªà¦¦à§à¦§à¦¤à¦¿ à¦¬à¦¾à¦›à¦¨à¦¿ à¦•à§°à¦•', aadhaarTitle: 'à¦†à¦§à¦¾à§° à¦¨à¦®à§à¦¬à§° à¦²à¦¿à¦–à¦•', mobileTitle: 'à¦®à§‹à¦¬à¦¾à¦‡à¦² à¦¨à¦®à§à¦¬à§° à¦²à¦¿à¦–à¦•', otpTitle: 'à¦…â€™à¦Ÿà¦¿à¦ªà¦¿ à¦¯à¦¾à¦šà¦¾à¦‡ à¦•à§°à¦•', successTitle: 'à¦à¦¬à¦¿à¦à¦‡à¦šà¦ à¦†à¦‡à¦¡à¦¿ à¦¤à§ˆà¦¯à¦¼à¦¾à§° à¦¹â€™à¦²', successSubtitle: 'à¦†à¦ªà§‹à¦¨à¦¾à§° à¦¹à§‡à¦²à§à¦¥ à¦à¦•à¦¾à¦‰à¦£à§à¦Ÿ à¦¸à¦¾à¦œà§à¥¤', viewCard: 'à¦à¦¬à¦¿à¦à¦‡à¦šà¦ à¦•à¦¾à§°à§à¦¡ à¦šà¦¾à¦“à¦•', healthProfile: 'à¦¹à§‡à¦²à§à¦¥ à¦ªà§à§°à§‹à¦«à¦¾à¦‡à¦²', linkedMobile: 'à¦²à¦¿à¦‚à¦• à¦®à§‹à¦¬à¦¾à¦‡à¦²', accountStatus: 'à¦à¦•à¦¾à¦‰à¦£à§à¦Ÿ à¦…à§±à¦¸à§à¦¥à¦¾', activeVerified: 'à¦¸à¦•à§à§°à¦¿à¦¯à¦¼ à¦†à§°à§ à¦¯à¦¾à¦šà¦¾à¦‡à¦•à§ƒà¦¤', reset: 'à¦à¦‡ à¦¡à¦¿à¦­à¦¾à¦‡à¦šà§° à¦ªà§°à¦¾ à¦à¦¬à¦¿à¦à¦‡à¦šà¦ à¦¡à¦¾à¦Ÿà¦¾ à¦†à¦à¦¤à§°à¦¾à¦“à¦•', resetConfirm: 'à¦à¦‡ à¦¡à¦¿à¦­à¦¾à¦‡à¦šà§° à¦ªà§°à¦¾ à¦à¦¬à¦¿à¦à¦‡à¦šà¦ à¦•à¦¾à§°à§à¦¡ à¦†à¦à¦¤à§°à¦¾à¦¬ à¦¨à§‡à¦•à¦¿?', notSpecified: 'à¦‰à¦²à§à¦²à§‡à¦– à¦¨à¦¾à¦‡' },
};

const ABHA_VISIBLE_TEXT: Record<Language, {
  secureNote: string;
  aadhaarOtp: string;
  mobileOtp: string;
  resend: string;
  resendIn: string;
  abhaId: string;
  abhaAddress: string;
  copyId: string;
  download: string;
  share: string;
}> = {
  en: { secureNote: 'End-to-end encrypted Â· NHA compliant', aadhaarOtp: 'Aadhaar OTP', mobileOtp: 'Mobile OTP', resend: 'Resend OTP', resendIn: 'in 30s', abhaId: 'ABHA ID', abhaAddress: 'ABHA Address', copyId: 'Copy ID', download: 'Download', share: 'Share' },
  hi: { secureNote: 'à¤à¤‚à¤¡-à¤Ÿà¥‚-à¤à¤‚à¤¡ à¤à¤¨à¥à¤•à¥à¤°à¤¿à¤ªà¥à¤Ÿà¥‡à¤¡ Â· NHA à¤…à¤¨à¥à¤°à¥‚à¤ª', aadhaarOtp: 'à¤†à¤§à¤¾à¤° à¤“à¤Ÿà¥€à¤ªà¥€', mobileOtp: 'à¤®à¥‹à¤¬à¤¾à¤‡à¤² à¤“à¤Ÿà¥€à¤ªà¥€', resend: 'à¤“à¤Ÿà¥€à¤ªà¥€ à¤«à¤¿à¤° à¤­à¥‡à¤œà¥‡à¤‚', resendIn: '30 à¤¸à¥‡à¤•à¤‚à¤¡ à¤®à¥‡à¤‚', abhaId: 'à¤à¤¬à¥€à¤à¤šà¤ à¤†à¤ˆà¤¡à¥€', abhaAddress: 'à¤à¤¬à¥€à¤à¤šà¤ à¤ªà¤¤à¤¾', copyId: 'à¤†à¤ˆà¤¡à¥€ à¤•à¥‰à¤ªà¥€ à¤•à¤°à¥‡à¤‚', download: 'à¤¡à¤¾à¤‰à¤¨à¤²à¥‹à¤¡', share: 'à¤¶à¥‡à¤¯à¤°' },
  mr: { secureNote: 'à¤à¤‚à¤¡-à¤Ÿà¥‚-à¤à¤‚à¤¡ à¤¸à¥à¤°à¤•à¥à¤·à¤¿à¤¤ Â· NHA à¤…à¤¨à¥à¤°à¥‚à¤ª', aadhaarOtp: 'à¤†à¤§à¤¾à¤° à¤“à¤Ÿà¥€à¤ªà¥€', mobileOtp: 'à¤®à¥‹à¤¬à¤¾à¤‡à¤² à¤“à¤Ÿà¥€à¤ªà¥€', resend: 'à¤“à¤Ÿà¥€à¤ªà¥€ à¤ªà¥à¤¨à¥à¤¹à¤¾ à¤ªà¤¾à¤ à¤µà¤¾', resendIn: '30 à¤¸à¥‡à¤•à¤‚à¤¦à¤¾à¤¤', abhaId: 'à¤à¤¬à¥€à¤à¤šà¤ à¤†à¤¯à¤¡à¥€', abhaAddress: 'à¤à¤¬à¥€à¤à¤šà¤ à¤ªà¤¤à¥à¤¤à¤¾', copyId: 'à¤†à¤¯à¤¡à¥€ à¤•à¥‰à¤ªà¥€', download: 'à¤¡à¤¾à¤‰à¤¨à¤²à¥‹à¤¡', share: 'à¤¶à¥‡à¤…à¤°' },
  bn: { secureNote: 'à¦à¦¨à§à¦¡-à¦Ÿà§-à¦à¦¨à§à¦¡ à¦à¦¨à¦•à§à¦°à¦¿à¦ªà§à¦Ÿà§‡à¦¡ Â· NHA à¦…à¦¨à§à¦—à¦¤', aadhaarOtp: 'à¦†à¦§à¦¾à¦° à¦“à¦Ÿà¦¿à¦ªà¦¿', mobileOtp: 'à¦®à§‹à¦¬à¦¾à¦‡à¦² à¦“à¦Ÿà¦¿à¦ªà¦¿', resend: 'à¦“à¦Ÿà¦¿à¦ªà¦¿ à¦†à¦¬à¦¾à¦° à¦ªà¦¾à¦ à¦¾à¦¨', resendIn: 'à§©à§¦ à¦¸à§‡à¦•à§‡à¦¨à§à¦¡à§‡', abhaId: 'à¦à¦¬à¦¿à¦à¦‡à¦šà¦ à¦†à¦‡à¦¡à¦¿', abhaAddress: 'à¦à¦¬à¦¿à¦à¦‡à¦šà¦ à¦ à¦¿à¦•à¦¾à¦¨à¦¾', copyId: 'à¦†à¦‡à¦¡à¦¿ à¦•à¦ªà¦¿', download: 'à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡', share: 'à¦¶à§‡à¦¯à¦¼à¦¾à¦°' },
  te: { secureNote: 'à°Žà°‚à°¡à±-à°Ÿà±-à°Žà°‚à°¡à± à°¸à±à°°à°•à±à°·à°¿à°¤à°‚ Â· NHA à°…à°¨à±à°—à±à°£à°‚', aadhaarOtp: 'à°†à°§à°¾à°°à± à°“à°Ÿà±€à°ªà±€', mobileOtp: 'à°®à±Šà°¬à±ˆà°²à± à°“à°Ÿà±€à°ªà±€', resend: 'à°“à°Ÿà±€à°ªà±€ à°®à°³à±à°²à±€ à°ªà°‚à°ªà°‚à°¡à°¿', resendIn: '30 à°¸à±†à°•à°¨à±à°²à°²à±‹', abhaId: 'à°à°¬à°¿à°¹à±†à°šà±â€Œà° à°à°¡à°¿', abhaAddress: 'à°à°¬à°¿à°¹à±†à°šà±â€Œà° à°šà°¿à°°à±à°¨à°¾à°®à°¾', copyId: 'à°à°¡à°¿ à°•à°¾à°ªà±€', download: 'à°¡à±Œà°¨à±â€Œà°²à±‹à°¡à±', share: 'à°·à±‡à°°à±' },
  ta: { secureNote: 'à®Žà®£à¯à®Ÿà¯-à®Ÿà¯-à®Žà®£à¯à®Ÿà¯ à®ªà®¾à®¤à¯à®•à®¾à®ªà¯à®ªà¯ Â· NHA à®‡à®£à®•à¯à®•à®®à¯', aadhaarOtp: 'à®†à®¤à®¾à®°à¯ à®“à®Ÿà®¿à®ªà®¿', mobileOtp: 'à®®à¯Šà®ªà¯ˆà®²à¯ à®“à®Ÿà®¿à®ªà®¿', resend: 'à®“à®Ÿà®¿à®ªà®¿ à®®à¯€à®£à¯à®Ÿà¯à®®à¯ à®…à®©à¯à®ªà¯à®ªà¯', resendIn: '30 à®µà®¿à®¨à®¾à®Ÿà®¿à®•à®³à®¿à®²à¯', abhaId: 'à®à®ªà®¿à®¹à¯†à®šà¯à® à®à®Ÿà®¿', abhaAddress: 'à®à®ªà®¿à®¹à¯†à®šà¯à® à®®à¯à®•à®µà®°à®¿', copyId: 'à®à®Ÿà®¿ à®¨à®•à®²à¯', download: 'à®ªà®¤à®¿à®µà®¿à®±à®•à¯à®•à¯', share: 'à®ªà®•à®¿à®°à¯' },
  kn: { secureNote: 'à²Žà²‚à²¡à³-à²Ÿà³-à²Žà²‚à²¡à³ à²¸à³à²°à²•à³à²·à²¿à²¤ Â· NHA à²…à²¨à³à²—à³à²£', aadhaarOtp: 'à²†à²§à²¾à²°à³ à²“à²Ÿà²¿à²ªà²¿', mobileOtp: 'à²®à³Šà²¬à³ˆà²²à³ à²“à²Ÿà²¿à²ªà²¿', resend: 'à²“à²Ÿà²¿à²ªà²¿ à²®à²°à³à²•à²³à³à²¹à²¿à²¸à²¿', resendIn: '30 à²¸à³†à²•à³†à²‚à²¡à²¿à²¨à²²à³à²²à²¿', abhaId: 'à²Žà²¬à²¿à²Žà²šà³â€Œà²Ž à²à²¡à²¿', abhaAddress: 'à²Žà²¬à²¿à²Žà²šà³â€Œà²Ž à²µà²¿à²³à²¾à²¸', copyId: 'à²à²¡à²¿ à²¨à²•à²²à³', download: 'à²¡à³Œà²¨à³â€Œà²²à³‹à²¡à³', share: 'à²¹à²‚à²šà²¿à²•à³†' },
  gu: { secureNote: 'àªàª¨à«àª¡-àªŸà«-àªàª¨à«àª¡ àª¸à«àª°àª•à«àª·àª¿àª¤ Â· NHA àª…àª¨à«àª°à«‚àªª', aadhaarOtp: 'àª†àª§àª¾àª° àª“àªŸà«€àªªà«€', mobileOtp: 'àª®à«‹àª¬àª¾àª‡àª² àª“àªŸà«€àªªà«€', resend: 'àª“àªŸà«€àªªà«€ àª«àª°à«€ àª®à«‹àª•àª²à«‹', resendIn: '30 àª¸à«‡àª•àª¨à«àª¡àª®àª¾àª‚', abhaId: 'àªàª¬à«€àªàªšàª àª†àªˆàª¡à«€', abhaAddress: 'àªàª¬à«€àªàªšàª àª¸àª°àª¨àª¾àª®à«àª‚', copyId: 'àª†àªˆàª¡à«€ àª•à«‰àªªà«€', download: 'àª¡àª¾àª‰àª¨àª²à«‹àª¡', share: 'àª¶à«‡àª°' },
  ml: { secureNote: 'à´Žàµ»à´¡àµ-à´Ÿàµ-à´Žàµ»à´¡àµ à´¸àµà´°à´•àµà´·à´¿à´¤à´‚ Â· NHA à´…à´¨àµà´¸à´°à´£à´‚', aadhaarOtp: 'à´†à´§à´¾àµ¼ à´’à´Ÿà´¿à´ªà´¿', mobileOtp: 'à´®àµŠà´¬àµˆàµ½ à´’à´Ÿà´¿à´ªà´¿', resend: 'à´’à´Ÿà´¿à´ªà´¿ à´µàµ€à´£àµà´Ÿàµà´‚ à´…à´¯à´•àµà´•àµà´•', resendIn: '30 à´¸àµ†à´•àµà´•àµ»à´¡à´¿àµ½', abhaId: 'à´Žà´¬à´¿à´Žà´šàµà´šàµà´Ž à´à´¡à´¿', abhaAddress: 'à´Žà´¬à´¿à´Žà´šàµà´šàµà´Ž à´µà´¿à´²à´¾à´¸à´‚', copyId: 'à´à´¡à´¿ à´ªà´•àµ¼à´¤àµà´¤àµà´•', download: 'à´¡àµ—àµºà´²àµ‹à´¡àµ', share: 'à´ªà´™àµà´•à´¿à´Ÿàµà´•' },
  pa: { secureNote: 'à¨à¨‚à¨¡-à¨Ÿà©‚-à¨à¨‚à¨¡ à¨¸à©à¨°à©±à¨–à¨¿à¨…à¨¤ Â· NHA à¨…à¨¨à©à¨•à©‚à¨²', aadhaarOtp: 'à¨†à¨§à¨¾à¨° à¨“à¨Ÿà©€à¨ªà©€', mobileOtp: 'à¨®à©‹à¨¬à¨¾à¨‡à¨² à¨“à¨Ÿà©€à¨ªà©€', resend: 'à¨“à¨Ÿà©€à¨ªà©€ à¨®à©à©œ à¨­à©‡à¨œà©‹', resendIn: '30 à¨¸à¨•à¨¿à©°à¨Ÿ à¨µà¨¿à©±à¨š', abhaId: 'à¨à¨¬à©€à¨à¨šà¨ à¨†à¨ˆà¨¡à©€', abhaAddress: 'à¨à¨¬à©€à¨à¨šà¨ à¨ªà¨¤à¨¾', copyId: 'à¨†à¨ˆà¨¡à©€ à¨•à¨¾à¨ªà©€', download: 'à¨¡à¨¾à¨Šà¨¨à¨²à©‹à¨¡', share: 'à¨¸à¨¼à©‡à¨…à¨°' },
  or: { secureNote: 'à¬à¬£à­à¬¡-à¬Ÿà­-à¬à¬£à­à¬¡ à¬¸à­à¬°à¬•à­à¬·à¬¿à¬¤ Â· NHA à¬…à¬¨à­à¬°à­‚à¬ª', aadhaarOtp: 'à¬†à¬§à¬¾à¬° à¬“à¬Ÿà¬¿à¬ªà¬¿', mobileOtp: 'à¬®à­‹à¬¬à¬¾à¬‡à¬² à¬“à¬Ÿà¬¿à¬ªà¬¿', resend: 'à¬“à¬Ÿà¬¿à¬ªà¬¿ à¬ªà­à¬¨à¬¿ à¬ªà¬ à¬¾à¬¨à­à¬¤à­', resendIn: '30 à¬¸à­‡à¬•à­‡à¬£à­à¬¡à¬°à­‡', abhaId: 'à¬à¬¬à¬¿à¬à¬šà¬ à¬†à¬‡à¬¡à¬¿', abhaAddress: 'à¬à¬¬à¬¿à¬à¬šà¬ à¬ à¬¿à¬•à¬£à¬¾', copyId: 'à¬†à¬‡à¬¡à¬¿ à¬•à¬ªà¬¿', download: 'à¬¡à¬¾à¬‰à¬¨à¬²à­‹à¬¡à­', share: 'à¬¸à­‡à­Ÿà¬¾à¬°' },
  as: { secureNote: 'à¦à¦£à§à¦¡-à¦Ÿà§-à¦à¦£à§à¦¡ à¦¸à§à§°à¦•à§à¦·à¦¿à¦¤ Â· NHA à¦…à¦¨à§à¦—à¦¤', aadhaarOtp: 'à¦†à¦§à¦¾à§° à¦…â€™à¦Ÿà¦¿à¦ªà¦¿', mobileOtp: 'à¦®à§‹à¦¬à¦¾à¦‡à¦² à¦…â€™à¦Ÿà¦¿à¦ªà¦¿', resend: 'à¦…â€™à¦Ÿà¦¿à¦ªà¦¿ à¦ªà§à¦¨à§° à¦ªà¦ à¦¾à¦“à¦•', resendIn: '30 à¦›à§‡à¦•à§‡à¦£à§à¦¡à¦¤', abhaId: 'à¦à¦¬à¦¿à¦à¦‡à¦šà¦ à¦†à¦‡à¦¡à¦¿', abhaAddress: 'à¦à¦¬à¦¿à¦à¦‡à¦šà¦ à¦ à¦¿à¦•à¦¨à¦¾', copyId: 'à¦†à¦‡à¦¡à¦¿ à¦•à¦ªà¦¿', download: 'à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡', share: 'à¦¶à§à¦¬à§‡à¦¯à¦¼à¦¾à§°' },
};

function makeAbhaId() {
  const r = () => Math.floor(1000 + Math.random() * 9000);
  return `91-${r()}-${r()}-${r()}`;
}

function nameToAbhaAddress(name: string) {
  return name.toLowerCase().replace(/\s+/g, '.').replace(/[^a-z.]/g, '') + '@abdm';
}

export default function ABHA() {
  const [, navigate] = useLocation();
  const { data: profile } = useGetUserProfile();
  const { data: children } = useListChildren();
  const activeChildId = useAppStore(s => s.activeChildId);
  const language = useAppStore(s => s.language);

  const activeChild = children?.find(c => c.id === activeChildId) || children?.[0];
  const ui = ABHA_TEXT[language] ?? ABHA_TEXT.en;
  const visible = ABHA_VISIBLE_TEXT[language] ?? ABHA_VISIBLE_TEXT.en;

  const [step, setStep] = useState<AbhaStep>(() => {
    try {
      const saved = localStorage.getItem(ABHA_STORAGE_KEY);
      return saved ? 'card' : 'home';
    } catch { return 'home'; }
  });
  const [hasAbha, setHasAbha] = useState(() => {
    try { return !!localStorage.getItem(ABHA_STORAGE_KEY); } catch { return false; }
  });
  const [abhaData, setAbhaData] = useState<AbhaData | null>(() => {
    try {
      const saved = localStorage.getItem(ABHA_STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });
  const [method, setMethod] = useState<'aadhaar' | 'mobile' | ''>('');
  const [aadhaarNum, setAadhaarNum] = useState('');
  const [mobileNum, setMobileNum] = useState(profile?.phone || '');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [masked, setMasked] = useState(true);
  const [copied, setCopied] = useState(false);

  const formatAadhaar = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 12);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
  };

  const sendOTP = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setOtpSent(true);
      setStep('otp');
    }, 1500);
  };

  const verifyOTP = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      const parentName = profile?.name || 'Parent';
      const childDob = activeChild?.dob
        ? new Date(activeChild.dob).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
        : 'â€”';
      const gender = activeChild?.gender || profile?.gender || ui.notSpecified;
      const phone = mobileNum || profile?.phone || '';
      const generated: AbhaData = {
        abhaId: makeAbhaId(),
        abhaAddress: nameToAbhaAddress(parentName),
        name: parentName,
        dob: childDob,
        gender,
        mobile: phone,
        linked: true,
      };
      setHasAbha(true);
      setAbhaData(generated);
      try { localStorage.setItem(ABHA_STORAGE_KEY, JSON.stringify(generated)); } catch {}
      setStep('success');
    }, 2000);
  };

  useEffect(() => {
    if (profile?.phone && !mobileNum) setMobileNum(profile.phone);
  }, [profile?.phone]);

  const copyAbhaId = () => {
    if (abhaData) {
      navigator.clipboard.writeText(abhaData.abhaId).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const resetAbha = () => {
    try { localStorage.removeItem(ABHA_STORAGE_KEY); } catch {}
    setHasAbha(false);
    setAbhaData(null);
    setStep('home');
  };

  const renderStep = () => {
    switch (step) {
      case 'home':
        return hasAbha && abhaData ? (
          <AbhaCardView ui={ui} visible={visible} abha={abhaData} masked={masked} onToggleMask={() => setMasked(!masked)} onCopy={copyAbhaId} copied={copied} onReset={resetAbha} />
        ) : (
          <AbhaHome ui={ui} onStart={() => setStep('method')} />
        );

      case 'method':
        return (
          <MethodSelect
            ui={ui}
            visible={visible}
            language={language}
            onSelect={(m) => { setMethod(m); setStep(m === 'aadhaar' ? 'aadhaar-input' : 'mobile-input'); }}
            onBack={() => setStep('home')}
          />
        );

      case 'aadhaar-input':
        return (
          <div className="p-4 space-y-4">
            <div className="flex items-center gap-3 mb-2">
              <button onClick={() => setStep('method')} className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                <ArrowLeft size={16} />
              </button>
              <h2 className="font-bold text-base">{ui.aadhaarTitle}</h2>
            </div>
            <SwasthyaSewaGuide
              prompt={getVoicePrompt(language, 'aadhaar')}
              language={language}
              onTranscript={(transcript) => setAadhaarNum(extractNumericSpeech(transcript, 12))}
              autoListen
              className="mb-2"
              showUi={false}
            />
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex gap-2 text-[12px] text-amber-800">
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
              <span>{getVoicePrompt(language, 'aadhaar')}</span>
            </div>
            <div>
              <label className="block text-xs font-bold text-muted-foreground mb-1.5">{ui.aadhaarTitle}</label>
              <input
                value={formatAadhaar(aadhaarNum)}
                onChange={e => setAadhaarNum(e.target.value.replace(/\s/g, ''))}
                placeholder="XXXX XXXX XXXX"
                className="w-full h-12 px-4 rounded-xl border-2 border-border focus:border-primary text-lg tracking-widest font-mono outline-none"
                inputMode="numeric"
              />
            </div>
            <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
              <Lock size={11} /> {visible.secureNote}
            </p>
            <button
              onClick={sendOTP}
              disabled={aadhaarNum.length !== 12 || loading}
              className="w-full h-12 bg-primary text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-primary/20"
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : 'OTP'}
            </button>
            <p className="text-[11px] text-center text-muted-foreground">{getVoicePrompt(language, 'aadhaar')}</p>
          </div>
        );

      case 'mobile-input':
        return (
          <div className="p-4 space-y-4">
            <div className="flex items-center gap-3 mb-2">
              <button onClick={() => setStep('method')} className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                <ArrowLeft size={16} />
              </button>
              <h2 className="font-bold text-base">{ui.mobileTitle}</h2>
            </div>
            <SwasthyaSewaGuide
              prompt={getVoicePrompt(language, 'mobile')}
              language={language}
              onTranscript={(transcript) => setMobileNum(extractNumericSpeech(transcript, 10))}
              autoListen
              className="mb-2"
              showUi={false}
            />
            <div>
              <label className="block text-xs font-bold text-muted-foreground mb-1.5">{ui.mobileTitle}</label>
              <div className="flex gap-2">
                <div className="h-12 px-3 rounded-xl border-2 border-border flex items-center text-sm font-semibold text-muted-foreground">+91</div>
                <input
                  value={mobileNum}
                  onChange={e => setMobileNum(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="98765 43210"
                  className="flex-1 h-12 px-4 rounded-xl border-2 border-border focus:border-primary text-base outline-none"
                  inputMode="numeric"
                />
              </div>
            </div>
            <button
              onClick={sendOTP}
              disabled={mobileNum.length !== 10 || loading}
              className="w-full h-12 bg-primary text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50 shadow-md shadow-primary/20"
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : 'OTP'}
            </button>
          </div>
        );

      case 'otp':
        return (
          <div className="p-4 space-y-4">
            <div className="flex items-center gap-3 mb-2">
              <button onClick={() => setStep(method === 'aadhaar' ? 'aadhaar-input' : 'mobile-input')} className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                <ArrowLeft size={16} />
              </button>
              <h2 className="font-bold text-base">{ui.otpTitle}</h2>
            </div>
            <SwasthyaSewaGuide
              prompt={getVoicePrompt(language, 'otp')}
              language={language}
              onTranscript={(transcript) => setOtp(extractNumericSpeech(transcript, 6))}
              autoListen
              className="mb-2"
              showUi={false}
            />
            <div className="text-center py-4">
              <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
                <Smartphone className="text-primary" size={24} />
              </div>
              <p className="text-sm font-semibold">{ui.otpTitle}</p>
              <p className="text-xs text-muted-foreground mt-1">{method === 'mobile' ? `+91 ${mobileNum}` : '+91 XXXXXXXX10'}</p>
            </div>
            <div>
              <label className="block text-xs font-bold text-muted-foreground mb-1.5">{ui.otpTitle}</label>
              <input
                value={otp}
                onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="------"
                className="w-full h-14 px-4 rounded-xl border-2 border-border focus:border-primary text-2xl tracking-[1rem] font-mono text-center outline-none"
                inputMode="numeric"
              />
            </div>
            <button
              onClick={verifyOTP}
              disabled={otp.length !== 6 || loading}
              className="w-full h-12 bg-primary text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50 shadow-md shadow-primary/20"
            >
              {loading ? (
                <><Loader2 size={18} className="animate-spin" /> {ui.successTitle}...</>
              ) : ui.viewCard}
            </button>
            <div className="flex items-center justify-center gap-2 text-[12px] text-muted-foreground">
              <button className="text-primary font-semibold flex items-center gap-1">
                <RefreshCw size={11} /> {visible.resend}
              </button>
              <span>{visible.resendIn}</span>
            </div>
          </div>
        );

      case 'success':
        return (
          <div className="p-4 flex flex-col items-center justify-center gap-4 py-8">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300 }}>
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="text-green-600" size={40} />
              </div>
            </motion.div>
            <div className="text-center">
              <h2 className="font-bold text-lg text-green-700">{ui.successTitle}</h2>
              <p className="text-sm text-muted-foreground mt-1">{ui.successSubtitle}</p>
            </div>
            <div className="w-full bg-green-50 border border-green-200 rounded-xl p-4 text-center">
              <p className="text-[11px] text-muted-foreground font-medium mb-1">{visible.abhaId}</p>
              <p className="text-xl font-bold tracking-widest text-green-800 font-mono">{abhaData?.abhaId}</p>
              <p className="text-xs text-muted-foreground mt-1">{abhaData?.abhaAddress}</p>
            </div>
            <div className="w-full space-y-2 text-[12px] text-muted-foreground bg-muted rounded-xl p-3">
              <p className="font-semibold text-foreground text-xs mb-2">{ui.benefitsTitle}</p>
              {ui.benefits.map((item, i) => (
                <div key={i} className="flex items-start gap-2">
                  <CheckCircle size={12} className="text-green-600 mt-0.5 shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => setStep('card')}
              className="w-full h-12 bg-primary text-white rounded-xl font-bold text-sm shadow-md shadow-primary/20"
            >
              {ui.viewCard}
            </button>
          </div>
        );

      case 'card':
        return abhaData ? (
          <AbhaCardView ui={ui} visible={visible} abha={abhaData} masked={masked} onToggleMask={() => setMasked(!masked)} onCopy={copyAbhaId} copied={copied} onReset={resetAbha} />
        ) : null;

      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-y-auto no-scrollbar">
      {/* Header */}
      <div className="bg-white border-b border-border/60 px-4 py-3 sticky top-0 z-10 shadow-sm">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/settings')} className="w-9 h-9 rounded-full bg-muted flex items-center justify-center">
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="font-display font-bold text-base">ABHA</h1>
            <p className="text-[11px] text-muted-foreground">{ui.subtitle}</p>
          </div>
          <div className="ml-auto">
            <Shield className="text-primary" size={22} />
          </div>
        </div>
      </div>

      <div className="flex-1 pb-20">
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
            {renderStep()}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function AbhaHome({ ui, onStart }: { ui: (typeof ABHA_TEXT)[Language]; onStart: () => void }) {
  return (
    <div className="p-4 space-y-4">
      <div className="bg-primary rounded-2xl p-5 text-white">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
            <Shield size={20} className="text-white" />
          </div>
          <div>
            <p className="font-bold text-sm">ABHA</p>
            <p className="text-white/70 text-[11px]">{ui.subtitle}</p>
          </div>
        </div>
        <p className="text-white/90 text-sm leading-relaxed">{ui.hero}</p>
      </div>

      <div className="space-y-2.5">
        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{ui.benefitsTitle}</p>
        <div className="grid grid-cols-3 gap-2">
          {ui.benefits.map((item) => (
            <div key={item} className="rounded-xl border border-primary/10 bg-primary/5 p-3 text-center">
              <p className="text-sm font-semibold text-primary">{item}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">ABHA</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 text-[11px] text-muted-foreground bg-blue-50 border border-blue-100 rounded-xl p-3">
        <Info size={13} className="text-blue-600 shrink-0" />
        <span>{ui.hero}</span>
      </div>

      <button
        onClick={onStart}
        className="w-full h-12 bg-primary text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
      >
        {ui.create} <ChevronRight size={16} />
      </button>
    </div>
  );
}

function MethodSelect({ ui, visible, language, onSelect, onBack }: { ui: (typeof ABHA_TEXT)[Language]; visible: (typeof ABHA_VISIBLE_TEXT)[Language]; language: Language; onSelect: (m: 'aadhaar' | 'mobile') => void; onBack: () => void }) {
  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center gap-3 mb-2">
        <button onClick={onBack} className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
          <ArrowLeft size={16} />
        </button>
        <h2 className="font-bold text-base">{ui.methodTitle}</h2>
      </div>
      <SwasthyaSewaGuide
        prompt={getVoicePrompt(language, 'abhaMethod')}
        language={language}
        allowVoiceInput={false}
        className="mb-2"
        showUi={false}
      />
      <p className="text-sm text-muted-foreground">{getVoicePrompt(language, 'abhaMethod')}</p>

      {[
        {
          id: 'aadhaar' as const,
          icon: Shield,
          title: visible.aadhaarOtp,
          desc: getVoicePrompt(language, 'aadhaar'),
          recommended: true,
          color: 'text-primary',
          bg: 'bg-primary/10',
        },
        {
          id: 'mobile' as const,
          icon: Smartphone,
          title: visible.mobileOtp,
          desc: getVoicePrompt(language, 'mobile'),
          recommended: false,
          color: 'text-secondary',
          bg: 'bg-secondary/10',
        },
      ].map(({ id, icon: Icon, title, desc, recommended, color, bg }) => (
        <button
          key={id}
          onClick={() => onSelect(id)}
          className="w-full text-left bg-white border-2 border-border hover:border-primary rounded-xl p-4 transition-all group"
        >
          <div className="flex items-start gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${bg}`}>
              <Icon size={20} className={color} />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="font-bold text-sm">{title}</span>
                {recommended && (
                  <span className="text-[10px] bg-green-100 text-green-700 border border-green-200 px-1.5 py-0.5 rounded-full font-bold">
                    ABHA
                  </span>
                )}
              </div>
              <p className="text-[12px] text-muted-foreground leading-relaxed">{desc}</p>
            </div>
            <ChevronRight size={16} className="text-muted-foreground mt-1 group-hover:text-primary transition-colors" />
          </div>
        </button>
      ))}

      <div className="bg-muted rounded-xl p-3 text-[11px] text-muted-foreground flex items-start gap-2">
        <Lock size={12} className="shrink-0 mt-0.5" />
        <span>{getVoicePrompt(language, 'aadhaar')}</span>
      </div>
    </div>
  );
}

function AbhaCardView({ ui, visible, abha, masked, onToggleMask, onCopy, copied, onReset }: {
  ui: (typeof ABHA_TEXT)[Language];
  visible: (typeof ABHA_VISIBLE_TEXT)[Language];
  abha: AbhaData;
  masked: boolean;
  onToggleMask: () => void;
  onCopy: () => void;
  copied: boolean;
  onReset?: () => void;
}) {
  return (
    <div className="p-4 space-y-4">
      {/* ABHA Card */}
      <div className="relative rounded-2xl overflow-hidden shadow-lg">
        <div className="absolute inset-0 bg-primary" />
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -translate-y-8 translate-x-8" />
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full translate-y-8 -translate-x-8" />
        <div className="relative p-5">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-white/60 text-[10px] font-semibold uppercase tracking-widest">{ui.viewCard}</p>
              <p className="text-white font-bold text-sm">{ui.subtitle}</p>
            </div>
            <div className="bg-white/20 rounded-xl p-2">
              <Shield size={20} className="text-white" />
            </div>
          </div>

          {/* ABHA ID */}
          <div className="mb-4">
            <p className="text-white/50 text-[10px] font-medium mb-1">{visible.abhaId}</p>
            <div className="flex items-center gap-2">
              <p className="text-white font-bold text-lg tracking-widest font-mono">
                {masked ? abha.abhaId.replace(/\d(?=.{4})/g, 'â€¢') : abha.abhaId}
              </p>
              <button onClick={onToggleMask} className="bg-white/20 rounded-lg p-1">
                {masked ? <Eye size={13} className="text-white" /> : <EyeOff size={13} className="text-white" />}
              </button>
            </div>
            <p className="text-white/70 text-[11px] mt-1 font-mono">{abha.abhaAddress}</p>
          </div>

          {/* User info */}
          <div className="flex items-end justify-between">
            <div>
              <p className="text-white/50 text-[10px]">{ui.healthProfile}</p>
              <p className="text-white font-bold text-sm">{abha.name}</p>
              <p className="text-white/70 text-[11px]">{abha.dob} Â· {abha.gender}</p>
            </div>
            <div className="text-right">
              <div className="bg-white rounded-lg p-1.5">
                <QrCode size={32} className="text-primary" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Action buttons */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { icon: copied ? Check : Copy, label: copied ? ui.activeVerified : visible.copyId, action: onCopy, active: copied },
          { icon: Download, label: visible.download, action: () => {}, active: false },
          { icon: Share2, label: visible.share, action: () => {}, active: false },
        ].map(({ icon: Icon, label, action, active }, i) => (
          <button
            key={i}
            onClick={action}
            className={`flex flex-col items-center gap-1.5 py-3 rounded-xl border text-xs font-semibold transition-all ${
              active ? 'bg-green-50 border-green-300 text-green-700' : 'bg-white border-border text-muted-foreground hover:border-primary hover:text-primary'
            }`}
          >
            <Icon size={18} />
            {label}
          </button>
        ))}
      </div>

      {/* Health Profile */}
      <div className="bg-white border border-border/60 rounded-xl p-4 space-y-3">
        <p className="font-bold text-sm">{ui.healthProfile}</p>
        {[
          { label: visible.abhaId, value: masked ? '91-â€¢â€¢â€¢â€¢-â€¢â€¢â€¢â€¢-9012' : abha.abhaId },
          { label: visible.abhaAddress, value: abha.abhaAddress },
          { label: ui.linkedMobile, value: abha.mobile },
          { label: ui.accountStatus, value: ui.activeVerified, isStatus: true },
        ].map(({ label, value, isStatus }, i) => (
          <div key={i} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
            <span className="text-[12px] text-muted-foreground">{label}</span>
            <span className={`text-[12px] font-semibold ${isStatus ? 'text-green-600' : 'text-foreground'}`}>
              {isStatus && <CheckCircle size={11} className="inline mr-1" />}{value}
            </span>
          </div>
        ))}
      </div>

      {ui === ABHA_TEXT.en && (
      <>
      {/* Linked Health Records section */}
      <div className="bg-white border border-border/60 rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="font-bold text-sm">Linked Records</p>
          <span className="text-[11px] text-primary font-semibold">3 Records</span>
        </div>
        {[
          { icon: 'ðŸ’‰', title: 'BCG Vaccination', date: '15 Mar 2024', facility: 'Municipal Health Centre' },
          { icon: 'ðŸ©º', title: 'Child Health Checkup', date: '28 Feb 2024', facility: "Dr. Priya's Clinic" },
          { icon: 'ðŸ’Š', title: 'OPV Dose 1', date: '10 Jan 2024', facility: 'PHC Andheri' },
        ].map((r, i) => (
          <div key={i} className={`flex items-center gap-3 py-2.5 ${i < 2 ? 'border-b border-border/50' : ''}`}>
            <span className="text-lg">{r.icon}</span>
            <div className="flex-1">
              <p className="text-xs font-semibold">{r.title}</p>
              <p className="text-[10px] text-muted-foreground">{r.facility} Â· {r.date}</p>
            </div>
            <ChevronRight size={14} className="text-muted-foreground" />
          </div>
        ))}
      </div>

      {/* Scheme benefits */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
        <div className="flex items-center gap-2 mb-2">
          <Star size={14} className="text-amber-600" />
          <p className="font-bold text-sm text-amber-900">PM-JAY Eligibility</p>
        </div>
        <p className="text-[12px] text-amber-800 leading-relaxed">
          Your ABHA ID is linked to Ayushman Bharat PM-JAY. You and your family may be eligible for coverage up to <span className="font-bold">â‚¹5 Lakh/year</span> at 25,000+ empanelled hospitals.
        </p>
        <button className="mt-2 text-[12px] text-amber-700 font-bold flex items-center gap-1">
          Check Eligibility <ChevronRight size={12} />
        </button>
      </div>

      </>
      )}

      {/* Reset */}
      {onReset && (
        <button
          onClick={() => { if (window.confirm(ui.resetConfirm)) onReset(); }}
          className="w-full text-center text-[11px] text-muted-foreground py-2 underline underline-offset-2"
        >
          {ui.reset}
        </button>
      )}
    </div>
  );
}
