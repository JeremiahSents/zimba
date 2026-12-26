import { useEffect, useState } from "react"
import { AccessibilityInfo, Animated, Easing, Text, View } from "react-native"
import Svg, { G, Path, Rect, Text as SvgText } from "react-native-svg"
import { Action, a, Logo, Screen } from "@/components/shared/controls"
import { colors as c } from "@/components/shared/ui"
import type { SocialProvider } from "@/core/auth/social"
import { SocialButtons } from "./social-buttons"

const CraneGroup = Animated.createAnimatedComponent(G)
function Construction() {
  const [phase] = useState(() => new Animated.Value(0))
  useEffect(() => {
    let mounted = true
    const loop = Animated.loop(
      Animated.timing(phase, {
        toValue: 100,
        duration: 9000,
        easing: Easing.linear,
        // The native driver can't move SVG groups.
        useNativeDriver: false,
      })
    )
    const animate = (still: boolean) => {
      if (!mounted) return
      loop.reset()
      if (!still) loop.start()
    }
    void AccessibilityInfo.isReduceMotionEnabled().then(animate)
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      animate
    )
    return () => {
      mounted = false
      subscription.remove()
      loop.stop()
    }
  }, [phase])
  const trolley = phase.interpolate({
    inputRange: [0, 20, 45, 65, 85, 100],
    outputRange: [0, -34, -34, 26, 26, 0],
  })
  const load = phase.interpolate({
    inputRange: [0, 20, 30, 35, 45, 65, 73, 78, 85, 100],
    outputRange: [0, 0, 14, 14, 0, 0, 14, 14, 0, 0],
  })
  return (
    <View
      style={{ width: "100%", aspectRatio: 342 / 250 }}
      accessible
      accessibilityLabel="Construction in progress, 74 percent complete"
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 342 250"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <G stroke={c.muted}>
          <Path d="M108 249V18M122 249V18M44 18H318M44 26H122M115 18V4M115 4L44 18M115 4L318 18" />
          <Path
            stroke={c.line}
            d="M108 249L122 228L108 207L122 186L108 165L122 144L108 123L122 102L108 81L122 60L108 39L122 18"
          />
          <Rect x={48} y={26} width={22} height={14} rx={2} fill={c.soft} />
          <CraneGroup x={trolley}>
            <Path d="M232 18V50" />
            <Rect x={224} y={15} width={16} height={6} rx={1.5} fill="white" />
            <CraneGroup y={load}>
              <Path d="M232 36V70" />
              <Rect
                x={204}
                y={70}
                width={56}
                height={5}
                rx={1}
                fill={c.green}
                stroke="none"
              />
            </CraneGroup>
          </CraneGroup>
          <Path d="M156 152V88H292V152M156 120H292" strokeDasharray="3 4" />
          <Path stroke={c.line} d="M190 88V152M224 88V152M258 88V152" />
        </G>
        <G stroke={c.green}>
          <Rect x={156} y={152} width={136} height={97} fill={c.mint} />
          <Path d="M156 184H292M156 217H292" opacity={0.45} />
          {[162, 194, 226].map((y) =>
            [168, 198, 236, 266].map((x) =>
              y === 226 && x === 236 ? null : (
                <Rect
                  key={`${x}-${y}`}
                  x={x}
                  y={y}
                  width={14}
                  height={13}
                  rx={1}
                  fill={x === 198 && y === 162 ? "#b9ded2" : "none"}
                />
              )
            )
          )}
          <Path d="M232 249V227H248V249M308 152V249M304 152H312M304 249H312" />
        </G>
        <SvgText x={316} y={204} fontSize={10} fill={c.green}>
          74%
        </SvgText>
        <Path d="M0 249H342" stroke={c.ink} />
      </Svg>
    </View>
  )
}
export function Welcome({
  login,
  request,
  social,
  message = "",
}: {
  login: () => void
  request: () => void
  social: (provider: SocialProvider) => void
  message?: string
}) {
  return (
    <Screen>
      <Logo />
      <View
        style={{
          flex: 1,
          justifyContent: "flex-end",
          paddingTop: 32,
          paddingBottom: 56,
          gap: 18,
        }}
      >
        <Construction />
        <View style={{ height: 3, backgroundColor: c.mint, borderRadius: 3 }}>
          <View
            style={{
              width: "74%",
              height: 3,
              borderRadius: 3,
              backgroundColor: c.green,
            }}
          />
        </View>
        <View style={[a.row, { justifyContent: "space-between" }]}>
          <Text style={[a.copy, { fontSize: 12 }]}>Ntinda Apartments</Text>
          <Text
            style={[a.copy, { fontSize: 12, fontVariant: ["tabular-nums"] }]}
          >
            412.6M / 560M
          </Text>
        </View>
        <Text
          style={[
            a.title,
            { fontSize: 34, lineHeight: 37, letterSpacing: -1.45 },
          ]}
        >
          Every shilling on site, accounted for.
        </Text>
      </View>
      <View style={{ gap: 10 }}>
        {message && (
          <Text
            accessibilityRole="alert"
            style={[a.error, { textAlign: "center" }]}
          >
            {message}
          </Text>
        )}
        <SocialButtons onSelect={social} />
        <Action label="Continue with email" onPress={login} />
      </View>
      <Text
        style={[
          a.copy,
          { textAlign: "center", paddingVertical: 18, fontSize: 14 },
        ]}
        onPress={request}
        accessibilityRole="button"
      >
        New company?{" "}
        <Text style={[a.label, { textDecorationLine: "underline" }]}>
          Request access
        </Text>
      </Text>
    </Screen>
  )
}
