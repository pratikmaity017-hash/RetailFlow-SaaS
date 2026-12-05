import React, { useEffect, useRef } from "react";
import { Animated, Easing, Image, StyleSheet, Text, View } from "react-native";

const COLORS = {
  background: "#050B2E",
  blue: "#245BFF",
  cyan: "#00D9FF",
  white: "#FFFFFF",
  muted: "#A7B7E8",
};

export default function LaunchScreen({ onAnimationComplete }) {
  const logoScale = useRef(new Animated.Value(0.65)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const glowOpacity = useRef(new Animated.Value(0)).current;
  const brandOpacity = useRef(new Animated.Value(0)).current;
  const brandTranslate = useRef(new Animated.Value(18)).current;
  const loaderOpacity = useRef(new Animated.Value(0)).current;
  const progressTranslate = useRef(new Animated.Value(-50)).current;

  useEffect(() => {
    const progressLoop = Animated.loop(
      Animated.timing(progressTranslate, {
        toValue: 150,
        duration: 1100,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );

    progressLoop.start();

    const animation = Animated.sequence([
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 5,
          tension: 65,
          useNativeDriver: true,
        }),
      ]),

      Animated.timing(glowOpacity, {
        toValue: 1,
        duration: 550,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),

      Animated.parallel([
        Animated.timing(brandOpacity, {
          toValue: 1,
          duration: 550,
          useNativeDriver: true,
        }),
        Animated.timing(brandTranslate, {
          toValue: 0,
          duration: 550,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),

      Animated.timing(loaderOpacity, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }),
    ]);

    animation.start(({ finished }) => {
      if (finished) {
        onAnimationComplete?.();
      }
    });

    return () => {
      animation.stop();
      progressLoop.stop();
    };
  }, [
    logoScale,
    logoOpacity,
    glowOpacity,
    brandOpacity,
    brandTranslate,
    loaderOpacity,
    progressTranslate,
    onAnimationComplete,
  ]);

  return (
    <View style={styles.container}>
      <View style={styles.centerContent}>
        <Animated.View
          style={[
            styles.glow,
            {
              opacity: glowOpacity,
              transform: [{ scale: logoScale }],
            },
          ]}
        />

        <Animated.View
          style={[
            styles.logoContainer,
            {
              opacity: logoOpacity,
              transform: [{ scale: logoScale }],
            },
          ]}
        >
          <Image
            source={require("../../../assets/launch-logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.brandContainer,
            {
              opacity: brandOpacity,
              transform: [{ translateY: brandTranslate }],
            },
          ]}
        >
          <Text style={styles.brandName}>
            Retail<Text style={styles.brandAccent}>Flow</Text>
          </Text>

          <Text style={styles.tagline}>
            SHOP {"\u2022"} MANAGE {"\u2022"} GROW
          </Text>
        </Animated.View>
      </View>

      <Animated.View
        style={[styles.loadingContainer, { opacity: loaderOpacity }]}
      >
        <View style={styles.loadingTrack}>
          <Animated.View
            style={[
              styles.loadingProgress,
              {
                transform: [{ translateX: progressTranslate }],
              },
            ]}
          />
        </View>

        <Text style={styles.loadingText}>Preparing your workspace</Text>
      </Animated.View>

      <Text style={styles.footer}>RETAILFLOW TECHNOLOGY</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  centerContent: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: -30,
  },
  glow: {
    position: "absolute",
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: COLORS.blue,
    shadowColor: COLORS.cyan,
    shadowOpacity: 0.9,
    shadowRadius: 65,
    elevation: 20,
  },
  logoContainer: {
    width: 230,
    height: 230,
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: "100%",
    height: "100%",
  },
  brandContainer: {
    alignItems: "center",
    marginTop: 24,
  },
  brandName: {
    fontSize: 37,
    fontWeight: "800",
    color: COLORS.white,
    letterSpacing: -1.5,
  },
  brandAccent: {
    color: COLORS.cyan,
  },
  tagline: {
    marginTop: 9,
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.muted,
    letterSpacing: 3,
  },
  loadingContainer: {
    position: "absolute",
    bottom: 100,
    width: 190,
    alignItems: "center",
  },
  loadingTrack: {
    width: 150,
    height: 3,
    borderRadius: 10,
    backgroundColor: "#26345F",
    overflow: "hidden",
  },
  loadingProgress: {
    width: 50,
    height: "100%",
    backgroundColor: COLORS.cyan,
    borderRadius: 10,
  },
  loadingText: {
    marginTop: 14,
    fontSize: 11,
    color: COLORS.muted,
    letterSpacing: 0.5,
  },
  footer: {
    position: "absolute",
    bottom: 38,
    fontSize: 9,
    color: "#56658F",
    letterSpacing: 2.5,
    fontWeight: "700",
  },
});
