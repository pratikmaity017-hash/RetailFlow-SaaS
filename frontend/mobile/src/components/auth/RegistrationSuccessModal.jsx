import React, { useEffect, useRef } from "react";
import { Animated, Modal, StyleSheet, Text, View } from "react-native";

const COLORS = ["#00D9FF", "#3978FF", "#7C5CFF", "#36D399", "#FFD166"];

const CONFETTI = [
  { left: "12%", delay: 0, rotate: "35deg" },
  { left: "25%", delay: 120, rotate: "-25deg" },
  { left: "40%", delay: 220, rotate: "55deg" },
  { left: "60%", delay: 80, rotate: "-45deg" },
  { left: "75%", delay: 180, rotate: "25deg" },
  { left: "88%", delay: 280, rotate: "-35deg" },
];

export default function RegistrationSuccessModal({
  visible,
  title = "Welcome to RetailFlow!",
  message = "Your account has been created successfully.",
  onComplete,
}) {
  const scale = useRef(new Animated.Value(0.5)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const checkScale = useRef(new Animated.Value(0)).current;
  const confettiProgress = useRef(
    CONFETTI.map(() => new Animated.Value(0)),
  ).current;

  const completed = useRef(false);

  useEffect(() => {
    if (!visible) {
      completed.current = false;
      scale.setValue(0.5);
      opacity.setValue(0);
      checkScale.setValue(0);
      confettiProgress.forEach((value) => value.setValue(0));
      return;
    }

    completed.current = false;

    const animations = [
      Animated.parallel([
        Animated.spring(scale, {
          toValue: 1,
          friction: 5,
          tension: 75,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 350,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(180),
          Animated.spring(checkScale, {
            toValue: 1,
            friction: 3,
            tension: 90,
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.stagger(
        90,
        confettiProgress.map((value, index) =>
          Animated.timing(value, {
            toValue: 1,
            duration: 850 + (index % 3) * 100,
            delay: CONFETTI[index].delay,
            useNativeDriver: true,
          }),
        ),
      ),
      Animated.delay(1700),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ];

    Animated.sequence(animations).start(({ finished }) => {
      if (finished && !completed.current) {
        completed.current = true;
        onComplete?.();
      }
    });

    return () => {
      scale.stopAnimation();
      opacity.stopAnimation();
      checkScale.stopAnimation();
      confettiProgress.forEach((value) => value.stopAnimation());
    };
  }, [visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => {}}
    >
      <View style={styles.backdrop}>
        <Animated.View
          style={[
            styles.card,
            {
              opacity,
              transform: [{ scale }],
            },
          ]}
        >
          <View style={styles.glow} />

          {CONFETTI.map((piece, index) => {
            const progress = confettiProgress[index];

            return (
              <Animated.View
                key={index}
                pointerEvents="none"
                style={[
                  styles.confetti,
                  {
                    left: piece.left,
                    backgroundColor: COLORS[index % COLORS.length],
                    opacity: progress.interpolate({
                      inputRange: [0, 0.2, 0.8, 1],
                      outputRange: [0, 1, 1, 0],
                    }),
                    transform: [
                      {
                        translateY: progress.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-30, 230],
                        }),
                      },
                      {
                        rotate: piece.rotate,
                      },
                    ],
                  },
                ]}
              />
            );
          })}

          <Animated.View
            style={[styles.iconCircle, { transform: [{ scale: checkScale }] }]}
          >
            <Text style={styles.check}>✓</Text>
          </Animated.View>

          <Text style={styles.eyebrow}>ACCOUNT CREATED</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          <View style={styles.sparkleRow}>
            <Text style={styles.sparkle}>✦</Text>
            <Text style={styles.sparkleSmall}>✧</Text>
            <Text style={styles.sparkle}>✦</Text>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(3, 8, 30, 0.92)",
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    minHeight: 330,
    backgroundColor: "#101A40",
    borderWidth: 1,
    borderColor: "#344B86",
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 25,
    paddingVertical: 35,
    overflow: "hidden",
  },
  glow: {
    position: "absolute",
    top: -100,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: "rgba(0, 217, 255, 0.10)",
  },
  confetti: {
    position: "absolute",
    top: 20,
    width: 8,
    height: 13,
    borderRadius: 3,
  },
  iconCircle: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: "#123D54",
    borderWidth: 2,
    borderColor: "#00D9FF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 25,
  },
  check: {
    color: "#00E6B0",
    fontSize: 48,
    fontWeight: "800",
  },
  eyebrow: {
    color: "#00D9FF",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 2,
    marginBottom: 12,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "900",
    textAlign: "center",
  },
  message: {
    color: "#A3B2D4",
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
    marginTop: 12,
  },
  sparkleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    marginTop: 22,
  },
  sparkle: {
    color: "#FFD166",
    fontSize: 19,
  },
  sparkleSmall: {
    color: "#00D9FF",
    fontSize: 14,
  },
});
