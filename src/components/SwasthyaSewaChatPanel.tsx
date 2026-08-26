import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Loader2, Mic, RotateCcw, SendHorizonal, Sparkles, Volume2 } from 'lucide-react';
import { Link } from 'wouter';
import { useListChildren } from '@workspace/api-client-react';

import BookingModalConnected from '@/components/BookingModalConnected';
import SwasthyaSewaGuide, {
  SwasthyaSewaAvatar,
  getGuideUiCopy,
  type SwasthyaSewaGuideHandle,
} from '@/components/SwasthyaSewaGuide';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { canonicalizeAssistantQuery, getAssistantUiCopy, localizeAssistantResponse, type AssistantIntent } from '@/lib/assistantLocale';
import { generateDaySlots, generateSessionSites, type BookingFacilityLike } from '@/lib/bookingSlots';
import { getCentersCopy } from '@/lib/centersLocale';
import { cn } from '@/lib/utils';
import { normalizeIndicDigits } from '@/lib/voice';
import { useAppStore, type Language } from '@/store';

type Message = {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  intent?: AssistantIntent;
  suggestions?: string[];
  actionData?: AssistantActionData;
};

type AssistantCenterOption = {
  id: string;
  name: string;
  address: string;
  distance?: string;
  type?: string;
  cost?: string;
};

type AssistantVaccineOption = {
  name: string;
  scheduledDate: string;
  status: string;
  ageLabel: string;
};

type AssistantSlotOption = {
  id: string;
  siteId: string;
  siteName: string;
  dateIso: string;
  dateLabel: string;
  time: string;
  capacityLeft: number;
};

type AssistantActionData = {
  centers?: AssistantCenterOption[];
  vaccines?: AssistantVaccineOption[];
  selected_center?: { id: string; name: string; address: string };
  slot_options?: AssistantSlotOption[];
};

type HealthFacility = BookingFacilityLike & {
  lat: number;
  lng: number;
  isFree: boolean;
  openHours: string;
  vaccinesAvailable: string[];
  district?: string;
  state?: string;
  pincode?: string;
  distanceKm?: number;
};

type BookingFlow =
  | { stage: 'idle' }
  | { stage: 'awaiting_location' }
  | { stage: 'awaiting_center'; facilities: HealthFacility[] }
  | { stage: 'awaiting_slot'; facility: HealthFacility; slots: AssistantSlotOption[] };

const BOOKING_TEXT = {
  en: {
    askLocation: 'To book an appointment, please share your city or use your current location.',
    searching: 'Checking the nearest government hospitals for you...',
    noLocation: 'Please share a city, pincode, district, or use your current location.',
    noHospitals: 'I could not find matching hospitals there. Please try another place.',
    chooseHospital: 'Here are the nearest hospitals. Please choose one.',
    chooseSlot: 'Please choose a time slot. I will open the booking page with your selection prefilled.',
    bookingOpened: 'Your booking page is ready. Please review it and tap the booking button yourself to finish.',
    useCurrentLocation: 'Use current location',
    locationBlocked: 'Location permission is blocked. Please type your city or pincode instead.',
    openSchedule: 'Open Schedule',
  },
  hi: {
    askLocation: 'à¤…à¤ªà¥‰à¤‡à¤‚à¤Ÿà¤®à¥‡à¤‚à¤Ÿ à¤¬à¥à¤• à¤•à¤°à¤¨à¥‡ à¤•à¥‡ à¤²à¤¿à¤ à¤…à¤ªà¤¨à¤¾ à¤¶à¤¹à¤° à¤¬à¤¤à¤¾à¤‡à¤ à¤¯à¤¾ à¤…à¤ªà¤¨à¥€ à¤®à¥Œà¤œà¥‚à¤¦à¤¾ à¤²à¥‹à¤•à¥‡à¤¶à¤¨ à¤‡à¤¸à¥à¤¤à¥‡à¤®à¤¾à¤² à¤•à¥€à¤œà¤¿à¤à¥¤',
    searching: 'à¤†à¤ªà¤•à¥‡ à¤²à¤¿à¤ à¤¨à¤œà¤¼à¤¦à¥€à¤•à¥€ à¤¸à¤°à¤•à¤¾à¤°à¥€ à¤…à¤¸à¥à¤ªà¤¤à¤¾à¤² à¤¦à¥‡à¤– à¤°à¤¹à¥€ à¤¹à¥‚à¤...',
    noLocation: 'à¤•à¥ƒà¤ªà¤¯à¤¾ à¤¶à¤¹à¤°, à¤ªà¤¿à¤¨à¤•à¥‹à¤¡, à¤œà¤¿à¤²à¤¾ à¤¬à¤¤à¤¾à¤‡à¤ à¤¯à¤¾ à¤…à¤ªà¤¨à¥€ à¤²à¥‹à¤•à¥‡à¤¶à¤¨ à¤‡à¤¸à¥à¤¤à¥‡à¤®à¤¾à¤² à¤•à¥€à¤œà¤¿à¤à¥¤',
    noHospitals: 'à¤‰à¤¸ à¤œà¤—à¤¹ à¤ªà¤° à¤®à¤¿à¤²à¤¤à¥‡-à¤œà¥à¤²à¤¤à¥‡ à¤…à¤¸à¥à¤ªà¤¤à¤¾à¤² à¤¨à¤¹à¥€à¤‚ à¤®à¤¿à¤²à¥‡à¥¤ à¤•à¥ƒà¤ªà¤¯à¤¾ à¤¦à¥‚à¤¸à¤°à¥€ à¤œà¤—à¤¹ à¤¬à¤¤à¤¾à¤‡à¤à¥¤',
    chooseHospital: 'à¤¯à¤¹ à¤†à¤ªà¤•à¥‡ à¤¨à¤œà¤¼à¤¦à¥€à¤•à¥€ à¤…à¤¸à¥à¤ªà¤¤à¤¾à¤² à¤¹à¥ˆà¤‚à¥¤ à¤•à¥ƒà¤ªà¤¯à¤¾ à¤à¤• à¤šà¥à¤¨à¤¿à¤à¥¤',
    chooseSlot: 'à¤•à¥ƒà¤ªà¤¯à¤¾ à¤à¤• à¤¸à¤®à¤¯ à¤¸à¥à¤²à¥‰à¤Ÿ à¤šà¥à¤¨à¤¿à¤à¥¤ à¤®à¥ˆà¤‚ à¤†à¤ªà¤•à¥€ à¤œà¤¾à¤¨à¤•à¤¾à¤°à¥€ à¤­à¤°à¤•à¤° à¤¬à¥à¤•à¤¿à¤‚à¤— à¤ªà¥‡à¤œ à¤–à¥‹à¤² à¤¦à¥‚à¤à¤—à¥€à¥¤',
    bookingOpened: 'à¤¬à¥à¤•à¤¿à¤‚à¤— à¤ªà¥‡à¤œ à¤¤à¥ˆà¤¯à¤¾à¤° à¤¹à¥ˆà¥¤ à¤•à¥ƒà¤ªà¤¯à¤¾ à¤¦à¥‡à¤–à¤•à¤° à¤…à¤‚à¤¤ à¤®à¥‡à¤‚ à¤¬à¥à¤•à¤¿à¤‚à¤— à¤¬à¤Ÿà¤¨ à¤ªà¤° à¤¸à¥à¤µà¤¯à¤‚ à¤Ÿà¥ˆà¤ª à¤•à¤°à¥‡à¤‚à¥¤',
    useCurrentLocation: 'à¤®à¥Œà¤œà¥‚à¤¦à¤¾ à¤²à¥‹à¤•à¥‡à¤¶à¤¨',
    locationBlocked: 'à¤²à¥‹à¤•à¥‡à¤¶à¤¨ à¤…à¤¨à¥à¤®à¤¤à¤¿ à¤¬à¤‚à¤¦ à¤¹à¥ˆà¥¤ à¤•à¥ƒà¤ªà¤¯à¤¾ à¤¶à¤¹à¤° à¤¯à¤¾ à¤ªà¤¿à¤¨à¤•à¥‹à¤¡ à¤²à¤¿à¤–à¥‡à¤‚à¥¤',
    openSchedule: 'à¤¶à¥‡à¤¡à¥à¤¯à¥‚à¤² à¤–à¥‹à¤²à¥‡à¤‚',
  },
  mr: {
    askLocation: 'à¤…à¤ªà¥‰à¤‡à¤‚à¤Ÿà¤®à¥‡à¤‚à¤Ÿ à¤¬à¥à¤• à¤•à¤°à¤£à¥à¤¯à¤¾à¤¸à¤¾à¤ à¥€ à¤¤à¥à¤®à¤šà¥‡ à¤¶à¤¹à¤° à¤¸à¤¾à¤‚à¤—à¤¾ à¤•à¤¿à¤‚à¤µà¤¾ à¤¤à¥à¤®à¤šà¥‡ à¤¸à¤§à¥à¤¯à¤¾à¤šà¥‡ à¤²à¥‹à¤•à¥‡à¤¶à¤¨ à¤µà¤¾à¤ªà¤°à¤¾.',
    searching: 'à¤¤à¥à¤®à¤šà¥à¤¯à¤¾à¤¸à¤¾à¤ à¥€ à¤œà¤µà¤³à¤šà¥€ à¤¸à¤°à¤•à¤¾à¤°à¥€ à¤°à¥à¤—à¥à¤£à¤¾à¤²à¤¯à¥‡ à¤ªà¤¾à¤¹à¤¤ à¤†à¤¹à¥‡...',
    noLocation: 'à¤•à¥ƒà¤ªà¤¯à¤¾ à¤¶à¤¹à¤°, à¤ªà¤¿à¤¨à¤•à¥‹à¤¡, à¤œà¤¿à¤²à¥à¤¹à¤¾ à¤¸à¤¾à¤‚à¤—à¤¾ à¤•à¤¿à¤‚à¤µà¤¾ à¤¤à¥à¤®à¤šà¥‡ à¤²à¥‹à¤•à¥‡à¤¶à¤¨ à¤µà¤¾à¤ªà¤°à¤¾.',
    noHospitals: 'à¤¤à¥à¤¯à¤¾ à¤ à¤¿à¤•à¤¾à¤£à¥€ à¤œà¥à¤³à¤£à¤¾à¤°à¥€ à¤°à¥à¤—à¥à¤£à¤¾à¤²à¤¯à¥‡ à¤¸à¤¾à¤ªà¤¡à¤²à¥€ à¤¨à¤¾à¤¹à¥€à¤¤. à¤¦à¥à¤¸à¤°à¥‡ à¤ à¤¿à¤•à¤¾à¤£ à¤µà¤¾à¤ªà¤°à¤¾.',
    chooseHospital: 'à¤¹à¥€ à¤œà¤µà¤³à¤šà¥€ à¤°à¥à¤—à¥à¤£à¤¾à¤²à¤¯à¥‡ à¤†à¤¹à¥‡à¤¤. à¤•à¥ƒà¤ªà¤¯à¤¾ à¤à¤• à¤¨à¤¿à¤µà¤¡à¤¾.',
    chooseSlot: 'à¤•à¥ƒà¤ªà¤¯à¤¾ à¤µà¥‡à¤³à¥‡à¤šà¤¾ à¤¸à¥à¤²à¥‰à¤Ÿ à¤¨à¤¿à¤µà¤¡à¤¾. à¤®à¥€ à¤¨à¤¿à¤µà¤¡ à¤­à¤°à¥‚à¤¨ à¤¬à¥à¤•à¤¿à¤‚à¤— à¤ªà¥‡à¤œ à¤‰à¤˜à¤¡à¤¤à¥‡.',
    bookingOpened: 'à¤¬à¥à¤•à¤¿à¤‚à¤— à¤ªà¥‡à¤œ à¤¤à¤¯à¤¾à¤° à¤†à¤¹à¥‡. à¤•à¥ƒà¤ªà¤¯à¤¾ à¤¤à¤ªà¤¾à¤¸à¤¾ à¤†à¤£à¤¿ à¤¶à¥‡à¤µà¤Ÿà¥€ à¤¬à¥à¤•à¤¿à¤‚à¤— à¤¬à¤Ÿà¤£ à¤¸à¥à¤µà¤¤à¤ƒ à¤¦à¤¾à¤¬à¤¾.',
    useCurrentLocation: 'à¤¸à¤§à¥à¤¯à¤¾à¤šà¥‡ à¤²à¥‹à¤•à¥‡à¤¶à¤¨',
    locationBlocked: 'à¤²à¥‹à¤•à¥‡à¤¶à¤¨ à¤ªà¤°à¤µà¤¾à¤¨à¤—à¥€ à¤¬à¤‚à¤¦ à¤†à¤¹à¥‡. à¤•à¥ƒà¤ªà¤¯à¤¾ à¤¶à¤¹à¤° à¤•à¤¿à¤‚à¤µà¤¾ à¤ªà¤¿à¤¨à¤•à¥‹à¤¡ à¤²à¤¿à¤¹à¤¾.',
    openSchedule: 'à¤µà¥‡à¤³à¤¾à¤ªà¤¤à¥à¤°à¤• à¤‰à¤˜à¤¡à¤¾',
  },
  bn: {
    askLocation: 'à¦…à§à¦¯à¦¾à¦ªà¦¯à¦¼à§‡à¦¨à§à¦Ÿà¦®à§‡à¦¨à§à¦Ÿ à¦¬à§à¦• à¦•à¦°à¦¤à§‡ à¦†à¦ªà¦¨à¦¾à¦° à¦¶à¦¹à¦° à¦¬à¦²à§à¦¨ à¦¬à¦¾ à¦¬à¦°à§à¦¤à¦®à¦¾à¦¨ à¦²à§‹à¦•à§‡à¦¶à¦¨ à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦° à¦•à¦°à§à¦¨à¥¤',
    searching: 'à¦†à¦ªà¦¨à¦¾à¦° à¦œà¦¨à§à¦¯ à¦•à¦¾à¦›à§‡à¦° à¦¸à¦°à¦•à¦¾à¦°à¦¿ à¦¹à¦¾à¦¸à¦ªà¦¾à¦¤à¦¾à¦² à¦¦à§‡à¦–à¦›à¦¿...',
    noLocation: 'à¦…à¦¨à§à¦—à§à¦°à¦¹ à¦•à¦°à§‡ à¦¶à¦¹à¦°, à¦ªà¦¿à¦¨à¦•à§‹à¦¡, à¦œà§‡à¦²à¦¾ à¦¬à¦²à§à¦¨ à¦¬à¦¾ à¦²à§‹à¦•à§‡à¦¶à¦¨ à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦° à¦•à¦°à§à¦¨à¥¤',
    noHospitals: 'à¦“à¦‡ à¦œà¦¾à¦¯à¦¼à¦—à¦¾à¦¯à¦¼ à¦®à¦¿à¦²à¦›à§‡ à¦à¦®à¦¨ à¦¹à¦¾à¦¸à¦ªà¦¾à¦¤à¦¾à¦² à¦ªà¦¾à¦“à¦¯à¦¼à¦¾ à¦¯à¦¾à¦¯à¦¼à¦¨à¦¿à¥¤ à¦…à¦¨à§à¦¯ à¦œà¦¾à¦¯à¦¼à¦—à¦¾ à¦šà§‡à¦·à§à¦Ÿà¦¾ à¦•à¦°à§à¦¨à¥¤',
    chooseHospital: 'à¦à¦—à§à¦²à¦¿ à¦†à¦ªà¦¨à¦¾à¦° à¦•à¦¾à¦›à§‡à¦° à¦¹à¦¾à¦¸à¦ªà¦¾à¦¤à¦¾à¦²à¥¤ à¦à¦•à¦Ÿà¦¿ à¦¬à§‡à¦›à§‡ à¦¨à¦¿à¦¨à¥¤',
    chooseSlot: 'à¦à¦•à¦Ÿà¦¿ à¦¸à¦®à¦¯à¦¼ à¦¸à§à¦²à¦Ÿ à¦¬à§‡à¦›à§‡ à¦¨à¦¿à¦¨à¥¤ à¦†à¦®à¦¿ à¦¤à¦¥à§à¦¯ à¦­à¦°à§‡ à¦¬à§à¦•à¦¿à¦‚ à¦ªà§‡à¦œ à¦–à§à¦²à§‡ à¦¦à§‡à¦¬à¥¤',
    bookingOpened: 'à¦¬à§à¦•à¦¿à¦‚ à¦ªà§‡à¦œ à¦ªà§à¦°à¦¸à§à¦¤à§à¦¤à¥¤ à¦¦à§‡à¦–à§‡ à¦¶à§‡à¦·à§‡ à¦¬à§à¦•à¦¿à¦‚ à¦¬à¦¾à¦Ÿà¦¨à§‡ à¦¨à¦¿à¦œà§‡ à¦Ÿà§à¦¯à¦¾à¦ª à¦•à¦°à§à¦¨à¥¤',
    useCurrentLocation: 'à¦¬à¦°à§à¦¤à¦®à¦¾à¦¨ à¦²à§‹à¦•à§‡à¦¶à¦¨',
    locationBlocked: 'à¦²à§‹à¦•à§‡à¦¶à¦¨ à¦…à¦¨à§à¦®à¦¤à¦¿ à¦¬à¦¨à§à¦§ à¦†à¦›à§‡à¥¤ à¦¶à¦¹à¦° à¦¬à¦¾ à¦ªà¦¿à¦¨à¦•à§‹à¦¡ à¦²à¦¿à¦–à§à¦¨à¥¤',
    openSchedule: 'à¦¸à¦®à§Ÿà¦¸à§‚à¦šà¦¿ à¦–à§à¦²à§à¦¨',
  },
  te: {
    askLocation: 'à°…à°ªà°¾à°¯à°¿à°‚à°Ÿà±â€Œà°®à±†à°‚à°Ÿà± à°¬à±à°•à± à°šà±‡à°¯à°¡à°¾à°¨à°¿à°•à°¿ à°®à±€ à°¨à°—à°°à°‚ à°šà±†à°ªà±à°ªà°‚à°¡à°¿ à°²à±‡à°¦à°¾ à°ªà±à°°à°¸à±à°¤à±à°¤ à°²à±Šà°•à±‡à°·à°¨à± à°‰à°ªà°¯à±‹à°—à°¿à°‚à°šà°‚à°¡à°¿.',
    searching: 'à°®à±€ à°•à±‹à°¸à°‚ à°¦à°—à±à°—à°°à°²à±‹à°¨à°¿ à°ªà±à°°à°­à±à°¤à±à°µ à°†à°¸à±à°ªà°¤à±à°°à±à°²à± à°šà±‚à°¸à±à°¤à±à°¨à±à°¨à°¾à°¨à±...',
    noLocation: 'à°¦à°¯à°šà±‡à°¸à°¿ à°¨à°—à°°à°‚, à°ªà°¿à°¨à±â€Œà°•à±‹à°¡à±, à°œà°¿à°²à±à°²à°¾ à°šà±†à°ªà±à°ªà°‚à°¡à°¿ à°²à±‡à°¦à°¾ à°²à±Šà°•à±‡à°·à°¨à± à°‰à°ªà°¯à±‹à°—à°¿à°‚à°šà°‚à°¡à°¿.',
    noHospitals: 'à°† à°ªà±à°°à°¾à°‚à°¤à°‚à°²à±‹ à°¸à°°à°¿à°ªà°¡à±‡ à°†à°¸à±à°ªà°¤à±à°°à±à°²à± à°¦à±Šà°°à°•à°²à±‡à°¦à±. à°‡à°‚à°•à±‹ à°šà±‹à°Ÿ à°ªà±à°°à°¯à°¤à±à°¨à°¿à°‚à°šà°‚à°¡à°¿.',
    chooseHospital: 'à°‡à°µà°¿ à°®à±€à°•à± à°¦à°—à±à°—à°°à°²à±‹à°¨à°¿ à°†à°¸à±à°ªà°¤à±à°°à±à°²à±. à°’à°•à°Ÿà°¿ à°Žà°‚à°šà±à°•à±‹à°‚à°¡à°¿.',
    chooseSlot: 'à°’à°• à°Ÿà±ˆà°®à± à°¸à±à°²à°¾à°Ÿà± à°Žà°‚à°šà±à°•à±‹à°‚à°¡à°¿. à°®à±€ à°Žà°‚à°ªà°¿à°•à°¤à±‹ à°¬à±à°•à°¿à°‚à°—à± à°ªà±‡à°œà±€ à°¤à±†à°°à°¿à°¸à±à°¤à°¾à°¨à±.',
    bookingOpened: 'à°¬à±à°•à°¿à°‚à°—à± à°ªà±‡à°œà±€ à°¸à°¿à°¦à±à°§à°‚à°—à°¾ à°‰à°‚à°¦à°¿. à°šà±‚à°¸à°¿ à°šà°¿à°µà°°à±à°²à±‹ à°¬à±à°•à°¿à°‚à°—à± à°¬à°Ÿà°¨à± à°®à±€à°°à± à°¨à±Šà°•à±à°•à°‚à°¡à°¿.',
    useCurrentLocation: 'à°ªà±à°°à°¸à±à°¤à±à°¤ à°²à±Šà°•à±‡à°·à°¨à±',
    locationBlocked: 'à°²à±Šà°•à±‡à°·à°¨à± à°…à°¨à±à°®à°¤à°¿ à°¨à°¿à°²à°¿à°ªà°¿à°µà±‡à°¶à°¾à°°à±. à°¨à°—à°°à°‚ à°²à±‡à°¦à°¾ à°ªà°¿à°¨à±â€Œà°•à±‹à°¡à± à°Ÿà±ˆà°ªà± à°šà±‡à°¯à°‚à°¡à°¿.',
    openSchedule: 'à°·à±†à°¡à±à°¯à±‚à°²à± à°¤à±†à°°à±à°µà±',
  },
  ta: {
    askLocation: 'à®…à®ªà¯à®ªà®¾à®¯à®¿à®£à¯à®Ÿà¯à®®à¯†à®£à¯à®Ÿà¯ à®ªà®¤à®¿à®µà¯ à®šà¯†à®¯à¯à®¯ à®‰à®™à¯à®•à®³à¯ à®¨à®•à®°à®¤à¯à®¤à¯ˆ à®šà¯Šà®²à¯à®²à¯à®™à¯à®•à®³à¯ à®…à®²à¯à®²à®¤à¯ à®¤à®±à¯à®ªà¯‹à®¤à¯ˆà®¯ à®‡à®Ÿà®¤à¯à®¤à¯ˆ à®ªà®¯à®©à¯à®ªà®Ÿà¯à®¤à¯à®¤à¯à®™à¯à®•à®³à¯.',
    searching: 'à®‰à®™à¯à®•à®³à¯à®•à¯à®•à®¾à®© à®…à®°à¯à®•à®¿à®²à¯à®³à¯à®³ à®…à®°à®šà¯ à®®à®°à¯à®¤à¯à®¤à¯à®µà®®à®©à¯ˆà®•à®³à¯ˆ à®ªà®¾à®°à¯à®•à¯à®•à®¿à®±à¯‡à®©à¯...',
    noLocation: 'à®¨à®•à®°à®®à¯, à®ªà®¿à®©à¯à®•à¯‹à®Ÿà¯, à®®à®¾à®µà®Ÿà¯à®Ÿà®®à¯ à®šà¯Šà®²à¯à®²à¯à®™à¯à®•à®³à¯ à®…à®²à¯à®²à®¤à¯ à®‡à®Ÿà®¤à¯à®¤à¯ˆ à®ªà®¯à®©à¯à®ªà®Ÿà¯à®¤à¯à®¤à¯à®™à¯à®•à®³à¯.',
    noHospitals: 'à®…à®¨à¯à®¤ à®‡à®Ÿà®¤à¯à®¤à®¿à®²à¯ à®ªà¯Šà®°à¯à®¨à¯à®¤à¯à®®à¯ à®®à®°à¯à®¤à¯à®¤à¯à®µà®®à®©à¯ˆà®•à®³à¯ à®•à®¿à®Ÿà¯ˆà®•à¯à®•à®µà®¿à®²à¯à®²à¯ˆ. à®µà¯‡à®±à¯ à®‡à®Ÿà®®à¯ à®®à¯à®¯à®±à¯à®šà®¿ à®šà¯†à®¯à¯à®¯à¯à®™à¯à®•à®³à¯.',
    chooseHospital: 'à®‡à®µà¯ˆ à®…à®°à¯à®•à®¿à®²à¯à®³à¯à®³ à®®à®°à¯à®¤à¯à®¤à¯à®µà®®à®©à¯ˆà®•à®³à¯. à®’à®©à¯à®±à¯ˆà®¤à¯ à®¤à¯‡à®°à¯à®¨à¯à®¤à¯†à®Ÿà¯à®•à¯à®•à®µà¯à®®à¯.',
    chooseSlot: 'à®’à®°à¯ à®¨à¯‡à®° à®‡à®Ÿà®¤à¯à®¤à¯ˆ à®¤à¯‡à®°à¯à®¨à¯à®¤à¯†à®Ÿà¯à®•à¯à®•à®µà¯à®®à¯. à®‰à®™à¯à®•à®³à¯ à®¤à¯‡à®°à¯à®µà¯à®Ÿà®©à¯ à®ªà®¤à®¿à®µà¯ à®ªà®•à¯à®•à®¤à¯à®¤à¯ˆà®¤à¯ à®¤à®¿à®±à®ªà¯à®ªà¯‡à®©à¯.',
    bookingOpened: 'à®ªà®¤à®¿à®µà¯ à®ªà®•à¯à®•à®®à¯ à®¤à®¯à®¾à®°à®¾à®• à®‰à®³à¯à®³à®¤à¯. à®ªà®¾à®°à¯à®¤à¯à®¤à¯ à®‡à®±à¯à®¤à®¿à®¯à®¿à®²à¯ à®ªà®¤à®¿à®µà¯ à®ªà¯Šà®¤à¯à®¤à®¾à®©à¯ˆ à®¨à¯€à®™à¯à®•à®³à¯‡ à®…à®´à¯à®¤à¯à®¤à®µà¯à®®à¯.',
    useCurrentLocation: 'à®¤à®±à¯à®ªà¯‹à®¤à¯ˆà®¯ à®‡à®Ÿà®®à¯',
    locationBlocked: 'à®‡à®Ÿ à®…à®©à¯à®®à®¤à®¿ à®®à¯à®Ÿà®•à¯à®•à®ªà¯à®ªà®Ÿà¯à®Ÿà¯à®³à¯à®³à®¤à¯. à®¨à®•à®°à®®à¯ à®…à®²à¯à®²à®¤à¯ à®ªà®¿à®©à¯à®•à¯‹à®Ÿà¯ à¦Ÿà¦¾à¦‡à®ªà¯ à®šà¯†à®¯à¯à®¯à¯à®™à¯à®•à®³à¯.',
    openSchedule: 'à®…à®Ÿà¯à®Ÿà®µà®£à¯ˆ à®¤à®¿à®±à®•à¯à®•',
  },
  kn: {
    askLocation: 'à²…à²ªà²¾à²¯à²¿à²‚à²Ÿà³à²®à³†à²‚à²Ÿà³ à²¬à³à²•à³ à²®à²¾à²¡à²²à³ à²¨à²¿à²®à³à²® à²¨à²—à²°à²µà²¨à³à²¨à³ à²¹à³‡à²³à²¿ à²…à²¥à²µà²¾ à²¨à²¿à²®à³à²® à²ˆà²—à²¿à²¨ à²¸à³à²¥à²³à²µà²¨à³à²¨à³ à²¬à²³à²¸à²¿.',
    searching: 'à²¨à²¿à²®à²—à²¾à²—à²¿ à²¹à²¤à³à²¤à²¿à²°à²¦ à²¸à²°à³à²•à²¾à²°à²¿ à²†à²¸à³à²ªà²¤à³à²°à³†à²—à²³à²¨à³à²¨à³ à²¨à³‹à²¡à³à²¤à³à²¤à²¿à²¦à³à²¦à³‡à²¨à³†...',
    noLocation: 'à²¦à²¯à²µà²¿à²Ÿà³à²Ÿà³ à²¨à²—à²°, à²ªà²¿à²¨à³â€Œà²•à³‹à²¡à³, à²œà²¿à²²à³à²²à³† à²¹à³‡à²³à²¿ à²…à²¥à²µà²¾ à²¸à³à²¥à²³ à²¬à²³à²¸à²¿.',
    noHospitals: 'à²† à²¸à³à²¥à²³à²¦à²²à³à²²à²¿ à²¹à³Šà²‚à²¦à³à²µ à²†à²¸à³à²ªà²¤à³à²°à³†à²—à²³à³ à²¸à²¿à²—à²²à²¿à²²à³à²². à²‡à²¨à³à²¨à³Šà²‚à²¦à³ à²¸à³à²¥à²³ à²ªà³à²°à²¯à²¤à³à²¨à²¿à²¸à²¿.',
    chooseHospital: 'à²‡à²µà³ à²¨à²¿à²®à³à²® à²¹à²¤à³à²¤à²¿à²°à²¦ à²†à²¸à³à²ªà²¤à³à²°à³†à²—à²³à³. à²¦à²¯à²µà²¿à²Ÿà³à²Ÿà³ à²’à²‚à²¦à²¨à³à²¨à³ à²†à²¯à³à²•à³†à²®à²¾à²¡à²¿.',
    chooseSlot: 'à²’à²‚à²¦à³ à²¸à²®à²¯ à²¸à³à²²à²¾à²Ÿà³ à²†à²¯à³à²•à³†à²®à²¾à²¡à²¿. à²¨à²¿à²®à³à²® à²†à²¯à³à²•à³†à²¯à³Šà²‚à²¦à²¿à²—à³† à²¬à³à²•à³à²•à²¿à²‚à²—à³ à²ªà³à²Ÿ à²¤à³†à²°à³à²¤à³à²¤à³‡à²¨à³†.',
    bookingOpened: 'à²¬à³à²•à³à²•à²¿à²‚à²—à³ à²ªà³à²Ÿ à²¸à²¿à²¦à³à²§à²µà²¾à²—à²¿à²¦à³†. à²¨à³‹à²¡à²¿ à²•à³Šà²¨à³†à²¯à²²à³à²²à²¿ à²¬à³à²•à³à²•à²¿à²‚à²—à³ à²¬à²Ÿà²¨à³ à²…à²¨à³à²¨à³ à²¨à³€à²µà³‡ à²’à²¤à³à²¤à²¿.',
    useCurrentLocation: 'à²ˆà²—à²¿à²¨ à²¸à³à²¥à²³',
    locationBlocked: 'à²¸à³à²¥à²³ à²…à²¨à³à²®à²¤à²¿ à²¨à²¿à²°à³à²¬à²‚à²§à²¿à²¸à²²à²¾à²—à²¿à²¦à³†. à²¨à²—à²° à²…à²¥à²µà²¾ à²ªà²¿à²¨à³â€Œà²•à³‹à²¡à³ à²Ÿà³ˆà²ªà³ à²®à²¾à²¡à²¿.',
    openSchedule: 'à²µà³‡à²³à²¾à²ªà²Ÿà³à²Ÿà²¿ à²¤à³†à²°à³†à²¯à²¿à²°à²¿',
  },
  gu: {
    askLocation: 'àª…àªªà«‹àª‡àª¨à«àªŸàª®à«‡àª¨à«àªŸ àª¬à«àª• àª•àª°àªµàª¾ àª®àª¾àªŸà«‡ àª¤àª®àª¾àª°à«àª‚ àª¶àª¹à«‡àª° àª•àª¹à«‹ àª…àª¥àªµàª¾ àª¹àª¾àª²àª¨à«àª‚ àª²à«‹àª•à«‡àª¶àª¨ àªµàª¾àªªàª°à«‹.',
    searching: 'àª¤àª®àª¾àª°àª¾ àª®àª¾àªŸà«‡ àª¨àªœà«€àª•àª¨à«€ àª¸àª°àª•àª¾àª°à«€ àª¹à«‹àª¸à«àªªàª¿àªŸàª²à«‹ àªœà«‹àªˆ àª°àª¹à«€ àª›à«àª‚...',
    noLocation: 'àª•à«ƒàªªàª¾ àª•àª°à«€àª¨à«‡ àª¶àª¹à«‡àª°, àªªàª¿àª¨àª•à«‹àª¡, àªœàª¿àª²à«àª²àª¾ àª•àª¹à«‹ àª…àª¥àªµàª¾ àª²à«‹àª•à«‡àª¶àª¨ àªµàª¾àªªàª°à«‹.',
    noHospitals: 'àª† àªœàª—à«àª¯àª¾àª àª®àª³àª¤à«€ àª¹à«‹àª¸à«àªªàª¿àªŸàª²à«‹ àª®àª³à«€ àª¨àª¥à«€. àª¬à«€àªœà«€ àªœàª—à«àª¯àª¾ àª…àªœàª®àª¾àªµà«‹.',
    chooseHospital: 'àª† àª¨àªœà«€àª•àª¨à«€ àª¹à«‹àª¸à«àªªàª¿àªŸàª²à«‹ àª›à«‡. àª•à«ƒàªªàª¾ àª•àª°à«€àª¨à«‡ àªàª• àªªàª¸àª‚àª¦ àª•àª°à«‹.',
    chooseSlot: 'àª•à«ƒàªªàª¾ àª•àª°à«€àª¨à«‡ àª¸àª®àª¯ àª¸à«àª²à«‹àªŸ àªªàª¸àª‚àª¦ àª•àª°à«‹. àª¤àª®àª¾àª°à«€ àªªàª¸àª‚àª¦àª—à«€ àª¸àª¾àª¥à«‡ àª¬à«àª•àª¿àª‚àª— àªªà«‡àªœ àª–à«‹àª²à«€ àª¦àªˆàª¶.',
    bookingOpened: 'àª¬à«àª•àª¿àª‚àª— àªªà«‡àªœ àª¤à«ˆàª¯àª¾àª° àª›à«‡. àª¤àªªàª¾àª¸à«€àª¨à«‡ àª›à«‡àª²à«àª²à«‡ àª¬à«àª•àª¿àª‚àª— àª¬àªŸàª¨ àª¤àª®à«‡ àªœ àª¦àª¬àª¾àªµà«‹.',
    useCurrentLocation: 'àª¹àª¾àª²àª¨à«àª‚ àª²à«‹àª•à«‡àª¶àª¨',
    locationBlocked: 'àª²à«‹àª•à«‡àª¶àª¨ àªªàª°àªµàª¾àª¨àª—à«€ àª¬àª‚àª§ àª›à«‡. àª¶àª¹à«‡àª° àª…àª¥àªµàª¾ àªªàª¿àª¨àª•à«‹àª¡ àª²àª–à«‹.',
    openSchedule: 'àª¶à«‡àª¡à«àª¯à«‚àª² àª–à«‹àª²à«‹',
  },
  ml: {
    askLocation: 'à´…à´ªàµà´ªàµ‹à´¯à´¿à´¨àµà´±àµà´®àµ†à´¨àµà´±àµ à´¬àµà´•àµà´•àµ à´šàµ†à´¯àµà´¯à´¾àµ» à´¨à´¿à´™àµà´™à´³àµà´Ÿàµ† à´¨à´—à´°à´‚ à´ªà´±à´¯àµà´• à´…à´²àµà´²àµ†à´™àµà´•à´¿àµ½ à´‡à´ªàµà´ªàµ‹à´´àµà´³àµà´³ à´¸àµà´¥à´²à´‚ à´‰à´ªà´¯àµ‹à´—à´¿à´•àµà´•àµà´•.',
    searching: 'à´¨à´¿à´™àµà´™àµ¾à´•àµà´•à´¾à´¯à´¿ à´¸à´®àµ€à´ªà´¤àµà´¤à´¿à´²àµà´³àµà´³ à´¸àµ¼à´•àµà´•à´¾àµ¼ à´†à´¶àµà´ªà´¤àµà´°à´¿à´•àµ¾ à´¨àµ‹à´•àµà´•àµà´•à´¯à´¾à´£àµ...',
    noLocation: 'à´¨à´—à´°à´‚, à´ªà´¿àµ»à´•àµ‹à´¡àµ, à´œà´¿à´²àµà´² à´ªà´±à´¯àµà´• à´…à´²àµà´²àµ†à´™àµà´•à´¿àµ½ à´¸àµà´¥à´²à´‚ à´‰à´ªà´¯àµ‹à´—à´¿à´•àµà´•àµà´•.',
    noHospitals: 'à´† à´¸àµà´¥à´²à´¤àµà´¤àµ à´šàµ‡à´°àµà´¨àµà´¨ à´†à´¶àµà´ªà´¤àµà´°à´¿à´•àµ¾ à´•à´£àµà´Ÿàµ†à´¤àµà´¤à´¾à´¨à´¾à´¯à´¿à´²àµà´². à´®à´±àµà´±àµŠà´°àµ à´¸àµà´¥à´²à´‚ à´¶àµà´°à´®à´¿à´•àµà´•àµà´•.',
    chooseHospital: 'à´‡à´µà´¯à´¾à´£àµ à´¸à´®àµ€à´ªà´¤àµà´¤à´¿à´²àµà´³àµà´³ à´†à´¶àµà´ªà´¤àµà´°à´¿à´•àµ¾. à´’à´¨àµà´¨àµ à´¤à´¿à´°à´žàµà´žàµ†à´Ÿàµà´•àµà´•àµà´•.',
    chooseSlot: 'à´’à´°àµ à´¸à´®à´¯à´‚ à´¸àµà´²àµ‹à´Ÿàµà´Ÿàµ à´¤à´¿à´°à´žàµà´žàµ†à´Ÿàµà´•àµà´•àµà´•. à´¨à´¿à´™àµà´™à´³àµà´Ÿàµ† à´¤à´¿à´°à´žàµà´žàµ†à´Ÿàµà´ªàµà´ªàµ‹à´Ÿàµ† à´¬àµà´•àµà´•à´¿à´‚à´—àµ à´ªàµ‡à´œàµ à´¤àµà´±à´•àµà´•àµà´‚.',
    bookingOpened: 'à´¬àµà´•àµà´•à´¿à´‚à´—àµ à´ªàµ‡à´œàµ à´¤à´¯àµà´¯à´¾à´±à´¾à´£àµ. à´ªà´°à´¿à´¶àµ‹à´§à´¿à´šàµà´šàµ à´…à´µà´¸à´¾à´¨à´‚ à´¬àµà´•àµà´•à´¿à´‚à´—àµ à´¬à´Ÿàµà´Ÿàµº à´¨à´¿à´™àµà´™àµ¾ à´¤à´¨àµà´¨àµ† à´…à´®àµ¼à´¤àµà´¤àµà´•.',
    useCurrentLocation: 'à´¨à´¿à´²à´µà´¿à´²àµ† à´¸àµà´¥à´²à´‚',
    locationBlocked: 'à´²àµŠà´•àµà´•àµ‡à´·àµ» à´…à´¨àµà´®à´¤à´¿ à´¤à´Ÿà´žàµà´žà´¿à´°à´¿à´•àµà´•àµà´¨àµà´¨àµ. à´¨à´—à´°à´‚ à´…à´²àµà´²àµ†à´™àµà´•à´¿àµ½ à´ªà´¿àµ»à´•àµ‹à´¡àµ à´Ÿàµˆà´ªàµà´ªàµ à´šàµ†à´¯àµà´¯àµà´•.',
    openSchedule: 'à´·àµ†à´¡àµà´¯àµ‚àµ¾ à´¤àµà´±à´•àµà´•àµà´•',
  },
  pa: {
    askLocation: 'à¨…à¨ªà¨¾à¨‡à©°à¨Ÿà¨®à©ˆà¨‚à¨Ÿ à¨¬à©à©±à¨• à¨•à¨°à¨¨ à¨²à¨ˆ à¨†à¨ªà¨£à¨¾ à¨¸à¨¼à¨¹à¨¿à¨° à¨¦à©±à¨¸à©‹ à¨œà¨¾à¨‚ à¨®à©Œà¨œà©‚à¨¦à¨¾ à¨²à©‹à¨•à©‡à¨¸à¨¼à¨¨ à¨µà¨°à¨¤à©‹à¥¤',
    searching: 'à¨¤à©à¨¹à¨¾à¨¡à©‡ à¨²à¨ˆ à¨¨à©‡à©œà¨²à©‡ à¨¸à¨°à¨•à¨¾à¨°à©€ à¨¹à¨¸à¨ªà¨¤à¨¾à¨² à¨µà©‡à¨– à¨°à¨¹à©€ à¨¹à¨¾à¨‚...',
    noLocation: 'à¨•à¨¿à¨°à¨ªà¨¾ à¨•à¨°à¨•à©‡ à¨¸à¨¼à¨¹à¨¿à¨°, à¨ªà¨¿à©°à¨¨à¨•à©‹à¨¡, à¨œà¨¼à¨¿à¨²à©à¨¹à¨¾ à¨¦à©±à¨¸à©‹ à¨œà¨¾à¨‚ à¨²à©‹à¨•à©‡à¨¸à¨¼à¨¨ à¨µà¨°à¨¤à©‹à¥¤',
    noHospitals: 'à¨‰à¨¸ à¨¥à¨¾à¨‚ à¨‰à©±à¨¤à©‡ à¨®à¨¿à¨²à¨¦à©‡ à¨¹à¨¸à¨ªà¨¤à¨¾à¨² à¨¨à¨¹à©€à¨‚ à¨®à¨¿à¨²à©‡à¥¤ à¨¹à©‹à¨° à¨¥à¨¾à¨‚ à¨…à¨œà¨¼à¨®à¨¾à¨“à¥¤',
    chooseHospital: 'à¨‡à¨¹ à¨¨à©‡à©œà¨²à©‡ à¨¹à¨¸à¨ªà¨¤à¨¾à¨² à¨¹à¨¨à¥¤ à¨•à¨¿à¨°à¨ªà¨¾ à¨•à¨°à¨•à©‡ à¨‡à©±à¨• à¨šà©à¨£à©‹à¥¤',
    chooseSlot: 'à¨•à¨¿à¨°à¨ªà¨¾ à¨•à¨°à¨•à©‡ à¨¸à¨®à©‡à¨‚ à¨¦à¨¾ à¨¸à¨²à¨¾à¨Ÿ à¨šà©à¨£à©‹à¥¤ à¨¤à©à¨¹à¨¾à¨¡à©€ à¨šà©‹à¨£ à¨¨à¨¾à¨² à¨¬à©à©±à¨•à¨¿à©°à¨— à¨ªà©‡à¨œ à¨–à©‹à¨²à©à¨¹à¨¾à¨‚à¨—à©€à¥¤',
    bookingOpened: 'à¨¬à©à©±à¨•à¨¿à©°à¨— à¨ªà©‡à¨œ à¨¤à¨¿à¨†à¨° à¨¹à©ˆà¥¤ à¨¦à©‡à¨– à¨•à©‡ à¨…à©°à¨¤ à¨µà¨¿à©±à¨š à¨¬à©à©±à¨•à¨¿à©°à¨— à¨¬à¨Ÿà¨¨ à¨¤à©à¨¸à©€à¨‚ à¨†à¨ª à¨¦à¨¬à¨¾à¨“à¥¤',
    useCurrentLocation: 'à¨®à©Œà¨œà©‚à¨¦à¨¾ à¨²à©‹à¨•à©‡à¨¸à¨¼à¨¨',
    locationBlocked: 'à¨²à©‹à¨•à©‡à¨¸à¨¼à¨¨ à¨‡à¨œà¨¾à¨œà¨¼à¨¤ à¨°à©à¨•à©€ à¨¹à©‹à¨ˆ à¨¹à©ˆà¥¤ à¨¸à¨¼à¨¹à¨¿à¨° à¨œà¨¾à¨‚ à¨ªà¨¿à©°à¨¨à¨•à©‹à¨¡ à¨²à¨¿à¨–à©‹à¥¤',
    openSchedule: 'à¨¸à¨¼à¨¡à¨¿à¨Šà¨² à¨–à©‹à¨²à©à¨¹à©‹',
  },
  or: {
    askLocation: 'à¬†à¬ªà¬à¬£à­à¬Ÿà¬®à­‡à¬£à­à¬Ÿ à¬¬à­à¬• à¬•à¬°à¬¿à¬¬à¬¾ à¬ªà¬¾à¬‡à¬ à¬†à¬ªà¬£à¬™à­à¬• à¬¸à¬¹à¬° à¬•à¬¹à¬¨à­à¬¤à­ à¬•à¬¿à¬®à­à¬¬à¬¾ à¬¬à¬°à­à¬¤à­à¬¤à¬®à¬¾à¬¨ à¬²à­‹à¬•à­‡à¬¸à¬¨ à¬¬à­à­Ÿà¬¬à¬¹à¬¾à¬° à¬•à¬°à¬¨à­à¬¤à­à¥¤',
    searching: 'à¬†à¬ªà¬£à¬™à­à¬• à¬ªà¬¾à¬‡à¬ à¬¨à¬¿à¬•à¬Ÿà¬¸à­à¬¥ à¬¸à¬°à¬•à¬¾à¬°à­€ à¬¹à¬¸à­à¬ªà¬¿à¬Ÿà¬¾à¬² à¬¦à­‡à¬–à­à¬›à¬¿...',
    noLocation: 'à¬¦à­Ÿà¬¾à¬•à¬°à¬¿ à¬¸à¬¹à¬°, à¬ªà¬¿à¬¨à¬•à­‹à¬¡, à¬œà¬¿à¬²à­à¬²à¬¾ à¬•à¬¹à¬¨à­à¬¤à­ à¬•à¬¿à¬®à­à¬¬à¬¾ à¬²à­‹à¬•à­‡à¬¸à¬¨ à¬¬à­à­Ÿà¬¬à¬¹à¬¾à¬° à¬•à¬°à¬¨à­à¬¤à­à¥¤',
    noHospitals: 'à¬¸à­‡à¬ à¬¾à¬°à­‡ à¬®à­‡à¬³ à¬¹à­‡à¬‰à¬¥à¬¿à¬¬à¬¾ à¬¹à¬¸à­à¬ªà¬¿à¬Ÿà¬¾à¬² à¬®à¬¿à¬³à¬¿à¬²à¬¾ à¬¨à¬¾à¬¹à¬¿à¬à¥¤ à¬…à¬¨à­à­Ÿ à¬¸à­à¬¥à¬¾à¬¨ à¬šà­‡à¬·à­à¬Ÿà¬¾ à¬•à¬°à¬¨à­à¬¤à­à¥¤',
    chooseHospital: 'à¬à¬—à­à¬¡à¬¿à¬• à¬¨à¬¿à¬•à¬Ÿà¬¸à­à¬¥ à¬¹à¬¸à­à¬ªà¬¿à¬Ÿà¬¾à¬²à¥¤ à¬¦à­Ÿà¬¾à¬•à¬°à¬¿ à¬—à­‹à¬Ÿà¬¿à¬ à¬¬à¬¾à¬›à¬¨à­à¬¤à­à¥¤',
    chooseSlot: 'à¬¦à­Ÿà¬¾à¬•à¬°à¬¿ à¬—à­‹à¬Ÿà¬¿à¬ à¬¸à¬®à­Ÿ à¬¸à­à¬²à¬Ÿ à¬¬à¬¾à¬›à¬¨à­à¬¤à­à¥¤ à¬†à¬ªà¬£à¬™à­à¬• à¬šà­Ÿà¬¨ à¬¸à¬¹ à¬¬à­à¬•à¬¿à¬‚ à¬ªà­‡à¬œ à¬–à­‹à¬²à¬¿à¬¦à­‡à¬¬à¬¿à¥¤',
    bookingOpened: 'à¬¬à­à¬•à¬¿à¬‚ à¬ªà­‡à¬œ à¬ªà­à¬°à¬¸à­à¬¤à­à¬¤ à¬…à¬›à¬¿à¥¤ à¬¦à­‡à¬–à¬¿ à¬¸à­‡à¬·à¬°à­‡ à¬¬à­à¬•à¬¿à¬‚ à¬¬à¬Ÿà¬¨ à¬†à¬ªà¬£ à¬¨à¬¿à¬œà­‡ à¬¦à¬¬à¬¾à¬¨à­à¬¤à­à¥¤',
    useCurrentLocation: 'à¬¬à¬°à­à¬¤à­à¬¤à¬®à¬¾à¬¨ à¬²à­‹à¬•à­‡à¬¸à¬¨',
    locationBlocked: 'à¬²à­‹à¬•à­‡à¬¸à¬¨ à¬…à¬¨à­à¬®à¬¤à¬¿ à¬¬à¬¨à­à¬¦ à¬…à¬›à¬¿à¥¤ à¬¸à¬¹à¬° à¬•à¬¿à¬®à­à¬¬à¬¾ à¬ªà¬¿à¬¨à¬•à­‹à¬¡ à¬²à­‡à¬–à¬¨à­à¬¤à­à¥¤',
    openSchedule: 'à¬¸à­‚à¬šà­€ à¬–à­‹à¬²à¬¨à­à¬¤à­',
  },
  as: {
    askLocation: 'à¦à¦ªà¦‡à¦£à§à¦Ÿà¦®à§‡à¦£à§à¦Ÿ à¦¬à§à¦• à¦•à§°à¦¿à¦¬à¦²à§ˆ à¦†à¦ªà§‹à¦¨à¦¾à§° à¦šà¦¹à§° à¦•à¦“à¦• à¦¨à¦¾à¦‡à¦¬à¦¾ à¦¬à§°à§à¦¤à¦®à¦¾à¦¨ à¦²à§‹à¦•à§‡à¦šà¦¨ à¦¬à§à¦¯à§±à¦¹à¦¾à§° à¦•à§°à¦•à¥¤',
    searching: 'à¦†à¦ªà§‹à¦¨à¦¾à§° à¦¬à¦¾à¦¬à§‡ à¦“à¦šà§°à§° à¦šà§°à¦•à¦¾à§°à§€ à¦¹à¦¾à¦¸à§à¦ªà¦¤à¦¾à¦² à¦šà¦¾à¦‡ à¦†à¦›à§‹à¦...',
    noLocation: 'à¦…à¦¨à§à¦—à§à§°à¦¹ à¦•à§°à¦¿ à¦šà¦¹à§°, à¦ªà¦¿à¦¨à¦•à§‹à¦¡, à¦œà¦¿à¦²à¦¾ à¦•à¦“à¦• à¦¨à¦¾à¦‡à¦¬à¦¾ à¦²à§‹à¦•à§‡à¦šà¦¨ à¦¬à§à¦¯à§±à¦¹à¦¾à§° à¦•à§°à¦•à¥¤',
    noHospitals: 'à¦¸à§‡à¦‡ à¦ à¦¾à¦‡à¦¤ à¦®à¦¿à¦² à¦¥à¦•à¦¾ à¦¹à¦¾à¦¸à§à¦ªà¦¤à¦¾à¦² à¦ªà§‹à§±à¦¾ à¦¨à¦—Ê¼à¦²à¥¤ à¦†à¦¨ à¦ à¦¾à¦‡ à¦šà§‡à¦·à§à¦Ÿà¦¾ à¦•à§°à¦•à¥¤',
    chooseHospital: 'à¦à¦‡à¦¬à§‹à§° à¦“à¦šà§°à§° à¦¹à¦¾à¦¸à§à¦ªà¦¤à¦¾à¦²à¥¤ à¦…à¦¨à§à¦—à§à§°à¦¹ à¦•à§°à¦¿ à¦à¦Ÿà¦¾à¦• à¦¬à¦¾à¦›à¦•à¥¤',
    chooseSlot: 'à¦à¦Ÿà¦¾ à¦¸à¦®à¦¯à¦¼ à¦¸à§à¦²à¦Ÿ à¦¬à¦¾à¦›à¦•à¥¤ à¦†à¦ªà§‹à¦¨à¦¾à§° à¦¬à¦¾à¦›à¦¨à¦¿à¦¸à¦¹ à¦¬à§à¦•à¦¿à¦‚ à¦ªà§‡à¦œ à¦–à§à¦²à¦¿ à¦¦à¦¿à¦®à¥¤',
    bookingOpened: 'à¦¬à§à¦•à¦¿à¦‚ à¦ªà§‡à¦œ à¦¸à¦¾à¦œà§ à¦†à¦›à§‡à¥¤ à¦šà¦¾à¦‡ à¦¶à§‡à¦·à¦¤ à¦¬à§à¦•à¦¿à¦‚ à¦¬à§à¦Ÿà¦¾à¦® à¦†à¦ªà§à¦¨à¦¿ à¦¨à¦¿à¦œà§‡à¦‡ à¦Ÿà§‡à¦ª à¦•à§°à¦•à¥¤',
    useCurrentLocation: 'à¦¬à§°à§à¦¤à¦®à¦¾à¦¨ à¦²à§‹à¦•à§‡à¦šà¦¨',
    locationBlocked: 'à¦²à§‹à¦•à§‡à¦šà¦¨ à¦…à¦¨à§à¦®à¦¤à¦¿ à¦¬à¦¨à§à¦§ à¦†à¦›à§‡à¥¤ à¦šà¦¹à§° à¦¬à¦¾ à¦ªà¦¿à¦¨à¦•à§‹à¦¡ à¦²à¦¿à¦–à¦•à¥¤',
    openSchedule: 'à¦¸à§‚à¦šà§€ à¦–à§‹à¦²à¦•',
  },
};

const DEFAULT_CHILD_NAME: Record<Language, string> = {
  en: 'your child',
  hi: 'à¤†à¤ªà¤•à¥‡ à¤¬à¤šà¥à¤šà¥‡',
  mr: 'à¤¤à¥à¤®à¤šà¥à¤¯à¤¾ à¤¬à¤¾à¤³à¤¾à¤¸à¤¾à¤ à¥€',
  bn: 'à¦†à¦ªà¦¨à¦¾à¦° à¦¶à¦¿à¦¶à§à¦° à¦œà¦¨à§à¦¯',
  te: 'à°®à±€ à°¬à°¿à°¡à±à°¡ à°•à±‹à°¸à°‚',
  ta: 'à®‰à®™à¯à®•à®³à¯ à®•à¯à®´à®¨à¯à®¤à¯ˆà®•à¯à®•à®¾à®•',
  kn: 'à²¨à²¿à²®à³à²® à²®à²—à³à²µà²¿à²—à²¾à²—à²¿',
  gu: 'àª¤àª®àª¾àª°àª¾ àª¬àª¾àª³àª• àª®àª¾àªŸà«‡',
  ml: 'à´¨à´¿à´™àµà´™à´³àµà´Ÿàµ† à´•àµà´žàµà´žà´¿à´¨àµ',
  pa: 'à¨¤à©à¨¹à¨¾à¨¡à©‡ à¨¬à©±à¨šà©‡ à¨²à¨ˆ',
  or: 'à¬†à¬ªà¬£à¬™à­à¬• à¬¶à¬¿à¬¶à­ à¬ªà¬¾à¬‡à¬',
  as: 'à¦†à¦ªà§‹à¦¨à¦¾à§° à¦¶à¦¿à¦¶à§à§° à¦¬à¦¾à¦¬à§‡',
};

const CURRENT_LOCATION_PATTERNS = ['current location', 'my location', 'use my location', 'near me', 'à¤²à¥‹à¤•à¥‡à¤¶à¤¨', 'àª…àªµàª¸à«àª¥àª¾àª¨', 'à¦¸à§à¦¥à¦¾à¦¨', 'à°¸à±à°¥à°¾à°¨à°‚', 'à®‡à®°à¯à®ªà¯à®ªà®¿à®Ÿà®®à¯', 'à²¸à³à²¥à²³', 'à´¸àµà´¥à´²à´‚', 'à¨²à©‹à¨•à©‡à¨¸à¨¼à¨¨', 'à¬…à¬¬à¬¸à­à¬¥à¬¾à¬¨'];

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeText(value: string) {
  return normalizeIndicDigits(value).toLowerCase().replace(/\s+/g, ' ').trim();
}

function haversine(lat1: number, lng1: number, lat2: number, lng2: number) {
  const radius = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDistance(distanceKm: number) {
  return distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(1)} km`;
}

function buildSlotOptions(facility: HealthFacility) {
  const options: AssistantSlotOption[] = [];
  for (const site of generateSessionSites(facility)) {
    for (const slot of Object.values(generateDaySlots(facility.id, site.id))) {
      if (!slot.available) continue;
      options.push({
        id: `${site.id}-${slot.date.toISOString()}`,
        siteId: site.id,
        siteName: site.siteName,
        dateIso: slot.date.toISOString(),
        dateLabel: slot.date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
        time: slot.time,
        capacityLeft: Math.max(0, slot.capacity - slot.booked),
      });
    }
  }
  return options.sort((a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime()).slice(0, 6);
}

function selectIndexFromText(text: string, max: number) {
  const match = normalizeText(text).match(/\b([1-9]\d?)\b/);
  if (!match) return null;
  const index = Number(match[1]) - 1;
  return index >= 0 && index < max ? index : null;
}

function containsIndicScript(text: string) {
  return /[\u0900-\u0D7F]/.test(text);
}

type ApproximateLocation = {
  lat: number;
  lng: number;
  city?: string;
  region?: string;
  country?: string;
};

function sanitizeAssistantActionData(value: unknown): AssistantActionData | undefined {
  if (!value || typeof value !== 'object') return undefined;

  const raw = value as Record<string, unknown>;
  const centers = Array.isArray(raw.centers)
    ? raw.centers
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return null;
          const center = entry as Record<string, unknown>;
          const id = center.id == null ? '' : String(center.id);
          const name = typeof center.name === 'string' ? center.name : '';
          const address = typeof center.address === 'string' ? center.address : '';
          if (!id || !name || !address) return null;
          return {
            id,
            name,
            address,
            distance: typeof center.distance === 'string' ? center.distance : undefined,
            type: typeof center.type === 'string' ? center.type : undefined,
            cost: typeof center.cost === 'string' ? center.cost : undefined,
          };
        })
        .filter((entry): entry is AssistantCenterOption => Boolean(entry))
    : undefined;

  const vaccines = Array.isArray(raw.vaccines)
    ? raw.vaccines
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return null;
          const vaccine = entry as Record<string, unknown>;
          const name = typeof vaccine.name === 'string' ? vaccine.name : '';
          const scheduledDate = typeof vaccine.scheduledDate === 'string' ? vaccine.scheduledDate : '';
          const status = typeof vaccine.status === 'string' ? vaccine.status : '';
          const ageLabel = typeof vaccine.ageLabel === 'string' ? vaccine.ageLabel : '';
          if (!name || !scheduledDate) return null;
          return { name, scheduledDate, status, ageLabel };
        })
        .filter((entry): entry is AssistantVaccineOption => Boolean(entry))
    : undefined;

  const slotOptions = Array.isArray(raw.slot_options)
    ? raw.slot_options
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return null;
          const slot = entry as Record<string, unknown>;
          const id = slot.id == null ? '' : String(slot.id);
          const siteId = slot.siteId == null ? '' : String(slot.siteId);
          const siteName = typeof slot.siteName === 'string' ? slot.siteName : '';
          const dateIso = typeof slot.dateIso === 'string' ? slot.dateIso : '';
          const dateLabel = typeof slot.dateLabel === 'string' ? slot.dateLabel : '';
          const time = typeof slot.time === 'string' ? slot.time : '';
          const capacityLeft = typeof slot.capacityLeft === 'number' ? slot.capacityLeft : 0;
          if (!id || !siteId || !siteName || !dateIso || !dateLabel || !time) return null;
          return { id, siteId, siteName, dateIso, dateLabel, time, capacityLeft };
        })
        .filter((entry): entry is AssistantSlotOption => Boolean(entry))
    : undefined;

  const selectedCenter = raw.selected_center && typeof raw.selected_center === 'object'
    ? (() => {
        const center = raw.selected_center as Record<string, unknown>;
        const id = center.id == null ? '' : String(center.id);
        const name = typeof center.name === 'string' ? center.name : '';
        const address = typeof center.address === 'string' ? center.address : '';
        return id && name && address ? { id, name, address } : undefined;
      })()
    : undefined;

  if (!centers && !vaccines && !slotOptions && !selectedCenter) {
    return undefined;
  }

  return {
    centers,
    vaccines,
    selected_center: selectedCenter,
    slot_options: slotOptions,
  };
}

export default function SwasthyaSewaChatPanel({ className }: { className?: string }) {
  const activeChildId = useAppStore((state) => state.activeChildId);
  const parentName = useAppStore((state) => state.parentName);
  const language = useAppStore((state) => state.language);
  const { data: children } = useListChildren();
  const child = children?.find((entry) => entry.id === activeChildId) ?? children?.[0];
  const childName = child?.name || DEFAULT_CHILD_NAME[language] || DEFAULT_CHILD_NAME.en;
  const assistantUi = getAssistantUiCopy(language);
  const guideUi = getGuideUiCopy(language);
  const bookingUi = BOOKING_TEXT[language as Language] ?? BOOKING_TEXT.en;
  const centersUi = getCentersCopy(language);
  const introText = localizeAssistantResponse(language, 'GENERAL', childName).message;
  const introSuggestions = localizeAssistantResponse(language, 'GENERAL', childName).suggestions;
  const englishFallback = useMemo(() => localizeAssistantResponse('en', 'GENERAL', childName), [childName]);

  const guideRef = useRef<SwasthyaSewaGuideHandle | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const datasetPromiseRef = useRef<Promise<HealthFacility[]> | null>(null);

  const [messages, setMessages] = useState<Message[]>([{ id: createId(), role: 'assistant', text: introText, suggestions: introSuggestions, intent: 'GENERAL' }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [dataset, setDataset] = useState<HealthFacility[] | null>(null);
  const [bookingFlow, setBookingFlow] = useState<BookingFlow>({ stage: 'idle' });
  const [guidePrompt, setGuidePrompt] = useState(introText);
  const [guideReplayToken, setGuideReplayToken] = useState(0);
  const [guideAutoListen, setGuideAutoListen] = useState(false);
  const [chatVoiceMode, setChatVoiceMode] = useState(false);
  const [bookingFacility, setBookingFacility] = useState<HealthFacility | null>(null);
  const [bookingSelection, setBookingSelection] = useState<{ siteId: string; dateIso: string } | null>(null);
  const [lastCoords, setLastCoords] = useState<{ lat: number; lng: number } | null>(null);

  const speak = useCallback((text: string, autoListen = false) => {
    setGuidePrompt(text);
    setGuideAutoListen(autoListen);
    setGuideReplayToken((value) => value + 1);
  }, []);

  const appendAssistant = useCallback((text: string, extra: Partial<Message> = {}, autoListen = false) => {
    const safeText = typeof text === 'string' && text.trim() ? text : introText;
    setMessages((current) => [...current, { id: createId(), role: 'assistant', text: safeText, ...extra }]);
    speak(safeText, autoListen);
  }, [introText, speak]);

  const appendUser = useCallback((text: string) => {
    setMessages((current) => [...current, { id: createId(), role: 'user', text }]);
  }, []);

  const ensureDataset = useCallback(async () => {
    if (dataset) return dataset;
    if (datasetPromiseRef.current) return datasetPromiseRef.current;
    const promise = fetch(`${import.meta.env.BASE_URL}health-facilities.json`).then(async (response) => {
      const data = (await response.json()) as HealthFacility[];
      setDataset(data);
      datasetPromiseRef.current = null;
      return data;
    });
    datasetPromiseRef.current = promise;
    return promise;
  }, [dataset]);

  const fetchApproximateLocation = useCallback(async (): Promise<ApproximateLocation | null> => {
    try {
      const response = await fetch('/api/location/approx');
      if (!response.ok) return null;
      const data = await response.json() as Partial<ApproximateLocation>;
      if (typeof data.lat !== 'number' || typeof data.lng !== 'number') {
        return null;
      }
      return {
        lat: data.lat,
        lng: data.lng,
        city: data.city,
        region: data.region,
        country: data.country,
      };
    } catch {
      return null;
    }
  }, []);

  const openBooking = useCallback((facility: HealthFacility, slot: AssistantSlotOption) => {
    setBookingFlow({ stage: 'idle' });
    setBookingFacility(facility);
    setBookingSelection({ siteId: slot.siteId, dateIso: slot.dateIso });
    appendAssistant(bookingUi.bookingOpened);
  }, [appendAssistant, bookingUi.bookingOpened]);

  const promptForSlots = useCallback((facility: HealthFacility) => {
    const slots = buildSlotOptions(facility);
    if (!slots.length) {
      setBookingFlow({ stage: 'awaiting_location' });
      appendAssistant(bookingUi.noHospitals, {}, true);
      return;
    }
    setBookingFlow({ stage: 'awaiting_slot', facility, slots });
    appendAssistant(bookingUi.chooseSlot, {
      intent: 'BOOK_APPOINTMENT',
      actionData: {
        selected_center: { id: facility.id, name: facility.name, address: facility.address },
        slot_options: slots,
      },
    }, true);
  }, [appendAssistant, bookingUi.chooseSlot, bookingUi.noHospitals]);

  const findByQuery = useCallback((facilities: HealthFacility[], query: string) => {
    const normalized = normalizeText(query);
    return facilities
      .map((facility) => {
        const haystack = normalizeText([facility.name, facility.city, facility.district, facility.state, facility.address, facility.pincode].filter(Boolean).join(' '));
        const score = haystack.includes(normalized) ? (haystack.startsWith(normalized) ? 10 : 1) : 0;
        return { facility, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((entry) => entry.facility);
  }, []);

  const handleLocation = useCallback(async (value: string) => {
    const normalized = normalizeText(value);
    if (!normalized) {
      appendAssistant(bookingUi.noLocation, {}, true);
      return;
    }

    if (CURRENT_LOCATION_PATTERNS.some((pattern) => normalized.includes(normalizeText(pattern)))) {
      appendAssistant(bookingUi.searching);
      try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000 });
        });
        const coords = { lat: position.coords.latitude, lng: position.coords.longitude };
        setLastCoords(coords);
        const facilities = (await ensureDataset())
          .map((facility) => ({ ...facility, distanceKm: haversine(coords.lat, coords.lng, facility.lat, facility.lng) }))
          .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
          .slice(0, 5);
        setBookingFlow({ stage: 'awaiting_center', facilities });
        appendAssistant(bookingUi.chooseHospital, {
          intent: 'BOOK_APPOINTMENT',
          actionData: {
            centers: facilities.map((facility) => ({
              id: facility.id,
              name: facility.name,
              address: facility.address,
              distance: facility.distanceKm != null ? formatDistance(facility.distanceKm) : undefined,
              type: facility.facilityType || facility.type,
              cost: facility.isFree ? centersUi.free : centersUi.paid,
            })),
          },
        }, true);
        return;
      } catch {
        const approximate = await fetchApproximateLocation();
        if (approximate) {
          const coords = { lat: approximate.lat, lng: approximate.lng };
          setLastCoords(coords);
          const facilities = (await ensureDataset())
            .map((facility) => ({ ...facility, distanceKm: haversine(coords.lat, coords.lng, facility.lat, facility.lng) }))
            .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
            .slice(0, 5);
          if (facilities.length) {
            setBookingFlow({ stage: 'awaiting_center', facilities });
            appendAssistant(bookingUi.chooseHospital, {
              intent: 'BOOK_APPOINTMENT',
              actionData: {
                centers: facilities.map((facility) => ({
                  id: facility.id,
                  name: facility.name,
                  address: facility.address,
                  distance: facility.distanceKm != null ? formatDistance(facility.distanceKm) : undefined,
                  type: facility.facilityType || facility.type,
                  cost: facility.isFree ? centersUi.free : centersUi.paid,
                })),
              },
            }, true);
            return;
          }
        }

        appendAssistant(bookingUi.locationBlocked, {}, true);
        return;
      }
    }

    appendAssistant(bookingUi.searching);
    const facilities = findByQuery(await ensureDataset(), value);
    if (!facilities.length) {
      setBookingFlow({ stage: 'awaiting_location' });
      appendAssistant(bookingUi.noHospitals, {}, true);
      return;
    }
    setBookingFlow({ stage: 'awaiting_center', facilities });
    appendAssistant(bookingUi.chooseHospital, {
      intent: 'BOOK_APPOINTMENT',
      actionData: {
        centers: facilities.map((facility) => ({
          id: facility.id,
          name: facility.name,
          address: facility.address,
          type: facility.facilityType || facility.type,
          cost: facility.isFree ? centersUi.free : centersUi.paid,
        })),
      },
    }, true);
  }, [appendAssistant, bookingUi.chooseHospital, bookingUi.locationBlocked, bookingUi.noHospitals, bookingUi.noLocation, bookingUi.searching, centersUi.free, centersUi.paid, ensureDataset, fetchApproximateLocation, findByQuery]);

  const handleFacilityChoice = useCallback(async (facilityId: string) => {
    const facilities = bookingFlow.stage === 'awaiting_center' ? bookingFlow.facilities : await ensureDataset();
    const facility = facilities.find((entry) => entry.id === facilityId) ?? facilities.find((entry) => entry.name === facilityId);
    if (facility) promptForSlots(facility);
  }, [bookingFlow, ensureDataset, promptForSlots]);

  const queryAssistant = useCallback(async (rawText: string) => {
    const { query, inferredIntent } = canonicalizeAssistantQuery(rawText);
    if (inferredIntent === 'BOOK_APPOINTMENT' || normalizeText(rawText).includes('book')) {
      setBookingFlow({ stage: 'awaiting_location' });
      appendAssistant(bookingUi.askLocation, { intent: 'BOOK_APPOINTMENT', suggestions: [bookingUi.useCurrentLocation] }, true);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/assistant/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: query, rawMessage: rawText, childId: child?.id, language, lat: lastCoords?.lat, lng: lastCoords?.lng }),
      });
      const data = await response.json();
      const fallbackIntent = (data.intent as AssistantIntent | undefined) ?? 'GENERAL';
      const englishIntentFallback = localizeAssistantResponse('en', fallbackIntent, childName);
      const safeMessage = language === 'en' && containsIndicScript(String(data.message || ''))
        ? englishIntentFallback.message
        : String(data.message || '');
      const safeSuggestions = language === 'en' && Array.isArray(data.suggestions) && data.suggestions.some((item: string) => containsIndicScript(String(item)))
        ? englishIntentFallback.suggestions
        : data.suggestions;

      setMessages((current) => [...current, {
        id: createId(),
        role: 'assistant',
        text: safeMessage || englishFallback.message,
        intent: data.intent,
        suggestions: safeSuggestions,
        actionData: sanitizeAssistantActionData(data.action_data),
      }]);
      speak(safeMessage || englishFallback.message, false);
    } catch {
      appendAssistant(introText, { intent: 'GENERAL', suggestions: introSuggestions });
    } finally {
      setLoading(false);
    }
  }, [appendAssistant, bookingUi.askLocation, bookingUi.useCurrentLocation, child?.id, childName, englishFallback.message, introSuggestions, introText, language, lastCoords?.lat, lastCoords?.lng, speak]);

  const handleMessage = useCallback(async (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    appendUser(trimmed);
    setInput('');

    if (bookingFlow.stage === 'awaiting_location') {
      await handleLocation(trimmed);
      return;
    }

    if (bookingFlow.stage === 'awaiting_center') {
      const index = selectIndexFromText(trimmed, bookingFlow.facilities.length);
      if (index != null) {
        promptForSlots(bookingFlow.facilities[index]);
        return;
      }
      const facility = bookingFlow.facilities.find((entry) => normalizeText(entry.name).includes(normalizeText(trimmed)));
      if (facility) {
        promptForSlots(facility);
        return;
      }
      appendAssistant(bookingUi.chooseHospital, {}, true);
      return;
    }

    if (bookingFlow.stage === 'awaiting_slot') {
      const index = selectIndexFromText(trimmed, bookingFlow.slots?.length ?? 0);
      if (index != null && bookingFlow.slots?.[index]) {
        openBooking(bookingFlow.facility, bookingFlow.slots[index]);
        return;
      }
      appendAssistant(bookingUi.chooseSlot, {}, true);
      return;
    }

    await queryAssistant(trimmed);
  }, [appendAssistant, appendUser, bookingFlow, bookingUi.chooseHospital, bookingUi.chooseSlot, handleLocation, openBooking, promptForSlots, queryAssistant]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  const lastAssistantId = useMemo(() => messages.filter((message) => message.role === 'assistant').at(-1)?.id ?? null, [messages]);
  const resetChat = useCallback(() => {
    setMessages([{ id: createId(), role: 'assistant', text: introText, suggestions: introSuggestions, intent: 'GENERAL' }]);
    setBookingFlow({ stage: 'idle' });
    setBookingFacility(null);
    setBookingSelection(null);
    setGuideAutoListen(false);
    setChatVoiceMode(false);
    speak(introText, false);
  }, [introSuggestions, introText, speak]);

  return (
    <div className={cn('flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-900/8', className)}>
      <div className="relative overflow-hidden border-b border-slate-200 bg-primary px-5 pb-5 pt-5 text-white">
        <div className="absolute -left-14 top-0 h-28 w-28 rounded-full bg-white/15 blur-2xl" />
        <div className="relative flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/15 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              Swasthya Sewa
            </div>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-white">{parentName ? `${parentName.split(' ')[0]}, ` : ''}{assistantUi.status}</h2>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-cyan-50/95">{introText}</p>
          </div>
          <motion.div animate={{ y: [0, -4, 0] }} transition={{ repeat: Number.POSITIVE_INFINITY, duration: 3.4, ease: 'easeInOut' }} className="flex h-28 w-24 shrink-0 items-center justify-center rounded-lg bg-white/92 p-3 shadow-2xl shadow-slate-900/15 ring-1 ring-white/70">
            <SwasthyaSewaAvatar />
          </motion.div>
        </div>
      </div>

      <SwasthyaSewaGuide ref={guideRef} className="pointer-events-none absolute -left-[9999px] top-0 h-px w-px overflow-hidden opacity-0" prompt={guidePrompt} language={language} replayToken={guideReplayToken} onTranscript={(transcript) => { void handleMessage(transcript); }} autoSpeak autoListen={guideAutoListen} allowMutedTts={chatVoiceMode} speechRate={1.25} />

      <ScrollArea className="min-h-0 flex-1 bg-[#f7faff]">
        <div className="space-y-4 px-4 py-5">
          <AnimatePresence initial={false}>
            {messages.map((message) => {
              const isAssistant = message.role === 'assistant';
              return (
                <motion.div key={message.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className={cn('flex', isAssistant ? 'justify-start' : 'justify-end')}>
                  <div className={cn('max-w-[88%]', isAssistant ? 'pr-8' : 'pl-8')}>
                    {isAssistant && <div className="mb-2 flex items-center gap-2 px-1"><div className="h-8 w-8 rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200"><SwasthyaSewaAvatar /></div><span className="text-xs font-semibold text-slate-500">Swasthya Sewa</span></div>}
                    <div className={cn('rounded-lg px-4 py-3 text-sm leading-relaxed shadow-sm', isAssistant ? 'bg-white text-slate-700 ring-1 ring-slate-200' : 'bg-primary text-white')}>{message.text}</div>

                    {message.intent === 'BOOK_APPOINTMENT' && message.actionData?.centers && (
                      <div className="mt-3 grid gap-3 rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm">
                        {message.actionData.centers.map((center, index) => (
                          <button key={center.id} type="button" onClick={() => { void handleFacilityChoice(center.id); }} className="rounded-2xl bg-slate-50 px-3 py-3 text-left transition hover:bg-slate-100">
                            <p className="text-sm font-semibold text-slate-900">{index + 1}. {center.name}</p>
                            <p className="mt-1 text-xs leading-relaxed text-slate-500">{center.address}</p>
                            <p className="mt-1 text-[11px] font-medium text-slate-500">{[center.distance, center.type, center.cost].filter(Boolean).join(' Â· ')}</p>
                          </button>
                        ))}
                      </div>
                    )}

                    {message.intent === 'BOOK_APPOINTMENT' && message.actionData?.slot_options && (
                      <div className="mt-3 grid gap-2 rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm">
                        {message.actionData.slot_options.map((slot, index) => (
                          <button key={slot.id} type="button" onClick={() => {
                            if (bookingFlow.stage === 'awaiting_slot') {
                              openBooking(bookingFlow.facility, slot);
                            }
                          }} className="rounded-2xl border border-slate-200 px-3 py-3 text-left transition hover:border-primary/30 hover:bg-primary/5">
                            <p className="text-sm font-semibold text-slate-900">{index + 1}. {slot.dateLabel}</p>
                            <p className="text-xs text-slate-500">{slot.time}</p>
                            <p className="mt-1 text-[11px] text-slate-500">{slot.siteName}</p>
                          </button>
                        ))}
                      </div>
                    )}

                    {message.intent === 'VACCINE_SCHEDULE' && message.actionData?.vaccines && (
                      <div className="mt-3 rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="grid gap-2">
                          {message.actionData.vaccines.slice(0, 4).map((vaccine) => (
                            <div key={`${vaccine.name}-${vaccine.scheduledDate}`} className="rounded-2xl bg-slate-50 px-3 py-3">
                              <p className="text-sm font-semibold text-slate-900">{vaccine.name}</p>
                              <p className="text-xs text-slate-500">{vaccine.scheduledDate} Â· {vaccine.ageLabel}</p>
                            </div>
                          ))}
                          <Link href="/schedule" className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">{bookingUi.openSchedule}<ArrowRight className="h-4 w-4" /></Link>
                        </div>
                      </div>
                    )}

                    {message.id === lastAssistantId && message.suggestions?.length ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {message.suggestions.map((suggestion) => (
                          <button key={suggestion} type="button" onClick={() => { void handleMessage(suggestion); }} className="rounded-full border border-primary/20 bg-primary/5 px-3 py-2 text-xs font-medium text-primary transition hover:bg-primary/10">
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {loading && <div className="rounded-[24px] bg-white px-4 py-3 text-sm text-slate-500 shadow-sm ring-1 ring-slate-200"><span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />{assistantUi.loading}</span></div>}
          <div ref={endRef} />
        </div>
      </ScrollArea>

      <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-3">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleMessage(input);
          }}
          className="flex items-center gap-2 rounded-[30px] border border-slate-200 bg-slate-50/85 p-2 shadow-sm"
        >
          <Input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={assistantUi.placeholder}
            className="h-12 flex-1 border-0 bg-transparent px-3 text-sm shadow-none focus-visible:ring-0"
          />
          <button
            type="button"
            onClick={() => { void guideRef.current?.replay(); }}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100"
            title={guideUi.hear}
            aria-label={guideUi.hear}
          >
            <Volume2 className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={() => { setChatVoiceMode(true); void guideRef.current?.listen(); }}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-primary/20 bg-primary/5 text-primary transition hover:bg-primary/10"
            title={guideUi.answer}
            aria-label={guideUi.answer}
          >
            <Mic className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={resetChat}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100"
            title={assistantUi.reset}
            aria-label={assistantUi.reset}
          >
            <RotateCcw className="h-4.5 w-4.5" />
          </button>
          <Button
            type="submit"
            size="icon"
            className="h-11 w-11 rounded-full bg-primary shadow-lg shadow-primary/20"
            disabled={!input.trim() || loading}
          >
            <SendHorizonal className="h-5 w-5" />
          </Button>
        </form>
      </div>

      {bookingFacility && bookingSelection && <BookingModalConnected facility={bookingFacility} initialSelection={bookingSelection} onClose={() => { setBookingFacility(null); setBookingSelection(null); }} />}
    </div>
  );
}
