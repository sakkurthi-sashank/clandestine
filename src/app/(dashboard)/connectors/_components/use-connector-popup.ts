"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";

import {
  CONNECTOR_CHANNEL,
  type ConnectorCallback,
  type ConnectorId,
  connectorCallbackSchema,
} from "@/lib/connectors";

const POPUP_WIDTH = 520;
const POPUP_HEIGHT = 720;

export function useConnectorPopup(
  id: ConnectorId,
  onResult: (result: ConnectorCallback, initiated: boolean) => Promise<void>,
) {
  const popupRef = useRef<Window | null>(null);
  const [waiting, setWaiting] = useState(false);

  const handleResult = useEffectEvent(async (result: ConnectorCallback) => {
    const initiated = popupRef.current !== null;
    popupRef.current = null;
    await onResult(result, initiated);
    setWaiting(false);
  });

  useEffect(() => {
    const channel = new BroadcastChannel(CONNECTOR_CHANNEL);
    channel.onmessage = ({ data }: MessageEvent<unknown>) => {
      const result = connectorCallbackSchema.safeParse(data);
      if (result.success && result.data.connector === id) {
        void handleResult(result.data);
      }
    };
    return () => channel.close();
  }, [id]);

  useEffect(() => {
    if (!waiting) return;

    const timer = window.setInterval(() => {
      const popup = popupRef.current;
      if (!popup?.closed) return;

      window.clearInterval(timer);
      window.setTimeout(() => {
        if (popupRef.current !== popup) return;
        popupRef.current = null;
        setWaiting(false);
      }, 1000);
    }, 500);

    return () => window.clearInterval(timer);
  }, [waiting]);

  function open(url: string) {
    const left = window.screenX + (window.outerWidth - POPUP_WIDTH) / 2;
    const top = window.screenY + (window.outerHeight - POPUP_HEIGHT) / 2;
    const popup = window.open(
      url,
      `connect-${id}`,
      `popup,width=${POPUP_WIDTH},height=${POPUP_HEIGHT},left=${left},top=${top}`,
    );

    if (!popup) return false;

    popupRef.current = popup;
    setWaiting(true);
    return true;
  }

  return { waiting, open };
}
