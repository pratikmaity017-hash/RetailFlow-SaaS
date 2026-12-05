import React, { useState, useEffect } from "react";
import { Redirect } from "expo-router";
import { useAuth } from "../context/AuthContext";
import LaunchScreen from "../components/launch/LaunchScreen";

const MINIMUM_LAUNCH_TIME = 4500;

export default function IndexPage() {
  const { status } = useAuth();

  const [animationFinished, setAnimationFinished] = useState(false);
  const [minimumTimeFinished, setMinimumTimeFinished] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setMinimumTimeFinished(true);
    }, MINIMUM_LAUNCH_TIME);

    return () => clearTimeout(timer);
  }, []);

  if (status === "loading" || !animationFinished || !minimumTimeFinished) {
    return (
      <LaunchScreen onAnimationComplete={() => setAnimationFinished(true)} />
    );
  }

  return status === "authenticated" ? (
    <Redirect href="/dashboard" />
  ) : (
    <Redirect href="/login" />
  );
}
