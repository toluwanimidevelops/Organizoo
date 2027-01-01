import React, { useEffect, useState, useRef, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useColorScheme } from "nativewind";
import Input from "@/components/auth/Input";
import GlobalButton from "@/components/global/GlobalButton";
import { useAppContext } from "@/context/AppContext";
import RNPickerSelect from "react-native-picker-select";
import { router } from "expo-router";
import { User } from "@/types/user";

interface InterestItem {
  id: string;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
}

const genderOptions = [
  { label: "Male", value: "male" },
  { label: "Female", value: "female" },
  { label: "Others", value: "other" },
];

const interestOptions: InterestItem[] = [
  { id: "tech", label: "Tech", icon: "hardware-chip" },
  { id: "design", label: "Design", icon: "brush" },
  { id: "music", label: "Music", icon: "musical-notes" },
  { id: "art", label: "Art", icon: "color-palette" },
  { id: "sports", label: "Sports", icon: "basketball" },
  { id: "food", label: "Food", icon: "fast-food" },
  { id: "others", label: "Others", icon: "ellipsis-horizontal" },
];

// Animateable Individual Interest Card
const AnimatedInterestCard = ({
  item,
  isSelected,
  isDark,
  onPress,
}: {
  item: InterestItem;
  isSelected: boolean;
  isDark: boolean;
  onPress: () => void;
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: isSelected ? 1.04 : 1,
      useNativeDriver: true,
      friction: 7,
      tension: 60,
    }).start();
  }, [isSelected, scaleAnim]);

  const activeColor = isDark ? "#FFFFFF" : "#100a30";
  const inactiveColor = isDark ? "#262626" : "#f3f4f6";

  return (
    <View className="w-[30%] mb-6 items-center">
      <Animated.View
        style={[
          interestStyles.cardContainer,
          {
            backgroundColor: isDark ? "#121212" : "#ffffff",
            borderWidth: isSelected ? 2 : 1,
            borderColor: isSelected ? activeColor : inactiveColor,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onPress}
          style={interestStyles.touchableArea}
        >
          <Ionicons name={item.icon} size={32} color={activeColor} />
        </TouchableOpacity>
      </Animated.View>
      <Text className="text-sm font-primary text-gray-800 dark:text-[#E5E5E5] font-medium text-center mt-2">
        {item.label}
      </Text>
    </View>
  );
};

const Onboarding = () => {
  const [step, setStep] = useState(1);
  const totalSteps = 4;
  const [slugError, setSlugError] = useState<boolean>(false);
  const [onboardingLoading, setOnboardingLoading] = useState(false);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const { user, slugExist, setUser, api } = useAppContext();
  const [data, setData] = useState<User | null>(null);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";

  useEffect(() => {
    if (user) setData(user);
  }, [user]);

  useEffect(() => {
    if (!data?.slug) return;

    const checkSlug = async () => {
      const isAvailable = await slugExist(data?.slug as string);
      setSlugError(!isAvailable);
    };

    checkSlug();
  }, [data?.slug, slugExist]);

  const checkBio = useMemo(() => (data?.bio?.length ?? 0) > 150, [data?.bio]);

  const handleNext = async () => {
    if (step < totalSteps) {
      setStep((prev) => prev + 1);
    } else {
      await handleSubmit();
    }
  };

  const handleBack = () => {
    if (step > 1) setStep((prev) => prev - 1);
  };

  const handleToggleInterest = (id: string) => {
    setSelectedInterests((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  };

  const handleUpdateField = (field: keyof User, value: any) => {
    setData((prev) => {
      if (!prev) return { [field]: value } as unknown as User;
      return { ...prev, [field]: value };
    });
  };

  const handleDeepUpdateField = (
    parentField: keyof User,
    childField: string,
    value: any,
    nestedField?: string,
  ) => {
    setData((prev) => {
      if (!prev) return prev;
      const updatedParent = { ...(prev[parentField] as any) };
      if (nestedField) {
        updatedParent[childField] = {
          ...updatedParent[childField],
          [nestedField]: value,
        };
      } else {
        updatedParent[childField] = value;
      }
      return { ...prev, [parentField]: updatedParent };
    });
  };

  const sanitizeSlug = (text: string) =>
    text
      .replace(/^@+/, "") // strip any leading @
      .replace(/\s/g, ""); // strip all whitespace

  const handleSubmit = async () => {
    try {
      setOnboardingLoading(true);
      const completePayload = { ...data, interests: selectedInterests };
      const { data: data1 } = await api.post(
        "/auth/updateProfile",
        completePayload,
      );
      if (data1.success) {
        setUser(data1.user as User);
        router.push("/(main)/(tabs)/(home)/home");
      }
    } catch (error) {
      console.error("Failed completing onboarding validation setup:", error);
    } finally {
      setOnboardingLoading(false);
    }
  };

  const isStepDisabled = () => {
    if (step === 1) {
      return (
        !data?.firstName?.trim() ||
        !data?.lastName?.trim() ||
        !data?.slug?.trim() ||
        slugError ||
        checkBio ||
        !data?.bio?.trim() ||
        !data?.gender?.trim()
      );
    }
    if (step === 2) return !data?.phone?.trim();
    if (step === 3)
      return !data?.location?.city?.trim() || !data?.location?.country?.trim();
    if (step === 4) return selectedInterests.length < 3;
    return false;
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f4f7fd] dark:bg-black p-5">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <View className="flex-row items-center justify-between mb-6">
          {step > 1 ? (
            <TouchableOpacity onPress={handleBack} className="p-2 -ml-2">
              <Ionicons
                name="arrow-back"
                size={24}
                color={isDark ? "#FFFFFF" : "#100a30"}
              />
            </TouchableOpacity>
          ) : (
            <View className="w-10" />
          )}

          <Text className="text-gray-400 font-secondary">
            Step {step} of {totalSteps}
          </Text>
        </View>

        {/* Progress Bar */}
        {step !== 4 && (
          <View className="h-1.5 w-full bg-gray-200 dark:bg-[#262626] rounded-full mb-7 overflow-hidden">
            <View
              className="h-full bg-[#100a30] dark:bg-white"
              style={{ width: `${(step / totalSteps) * 100}%` }}
            />
          </View>
        )}

        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}
        >
          {/* STEP 1: ACCOUNT TYPE & BIOLOGY */}
          {step === 1 && (
            <View className="gap-y-4">
              <View className="mb-1">
                <Text className="text-2xl font-primary-bold text-gray-900 dark:text-white">
                  Tell us about yourself
                </Text>
              </View>
              <Input
                label="First Name"
                placeholder="Enter your first name"
                value={data?.firstName || ""}
                setValue={(text: string) =>
                  handleUpdateField("firstName", text)
                }
              />
              <Input
                label="Last Name"
                placeholder="Enter your last name"
                value={data?.lastName || ""}
                setValue={(text: string) => handleUpdateField("lastName", text)}
              />
              <Input
                label="Slug"
                error={slugError}
                errorMessage="A user with this slug already exists"
                placeholder="user10002"
                value={data?.slug || ""}
                setValue={(text: string) =>
                  handleUpdateField("slug", sanitizeSlug(text))
                }
              />
              <Input
                label="Bio"
                placeholder="Tell us a little about yourself..."
                value={data?.bio || ""}
                error={checkBio}
                multiline={true}
                setValue={(text: string) => handleUpdateField("bio", text)}
                downText={`${data?.bio?.length ?? 0}/150`}
              />
              <View className="flex-col gap-1">
                <Text className="text-gray-700 dark:text-[#E5E5E5] font-main text-lg">
                  Gender <Text className="text-red-500">*</Text>
                </Text>
                <View className="relative w-full bg-transparent border border-gray-200 dark:border-[#262626] rounded-md h-[50px] justify-center">
                  <RNPickerSelect
                    placeholder={{ label: "Select your gender", value: null }}
                    items={genderOptions}
                    value={data?.gender || null}
                    onValueChange={(value) =>
                      handleUpdateField("gender", value)
                    }
                    style={getPickerStyles(isDark)}
                    darkTheme={isDark}
                    useNativeAndroidPickerStyle={false}
                    Icon={() => (
                      <View style={styles.iconContainer}>
                        <Ionicons
                          name="chevron-down"
                          size={15}
                          color="#9ca3af"
                        />
                      </View>
                    )}
                  />
                </View>
              </View>
            </View>
          )}

          {/* STEP 2: COMMUNICATIONS */}
          {step === 2 && (
            <View className="gap-y-4">
              <Text className="text-2xl mb-1 font-primary-bold text-gray-900 dark:text-white">
                Account Communications
              </Text>
              <Input
                label="Phone Number"
                placeholder="+234 000 000 0000"
                keyboardType="phone-pad"
                value={data?.phone || ""}
                setValue={(text: string) => handleUpdateField("phone", text)}
              />
            </View>
          )}

          {/* STEP 3: REGIONAL LOCATION */}
          {step === 3 && (
            <View className="gap-y-4">
              <Text className="text-2xl font-primary-bold mb-1 text-gray-900 dark:text-white">
                Where are you located?
              </Text>
              <Input
                label="Country"
                placeholder="e.g. Nigeria"
                value={data?.location?.country || ""}
                setValue={(text: string) =>
                  handleDeepUpdateField("location", "country", text)
                }
              />
              <Input
                label="City"
                placeholder="e.g. Lagos"
                value={data?.location?.city || ""}
                setValue={(text: string) =>
                  handleDeepUpdateField("location", "city", text)
                }
              />
              <Input
                label="Street Address"
                placeholder="e.g. 12 Broad Street"
                important={false}
                value={data?.location?.street || ""}
                setValue={(text: string) =>
                  handleDeepUpdateField("location", "street", text)
                }
              />
              <View className="flex-row gap-x-3">
                <View className="flex-1">
                  <Input
                    label="Postal Code"
                    placeholder="100001"
                    important={false}
                    value={data?.location?.postalCode || ""}
                    setValue={(text: string) =>
                      handleDeepUpdateField("location", "postalCode", text)
                    }
                  />
                </View>
                <View className="flex-1">
                  <Input
                    label="State/Region"
                    placeholder="Lagos State"
                    important={false}
                    value={data?.location?.region || ""}
                    setValue={(text: string) =>
                      handleDeepUpdateField("location", "region", text)
                    }
                  />
                </View>
              </View>
            </View>
          )}

          {/* STEP 4: INTERESTS WITH TECH & SPRINGS */}
          {step === 4 && (
            <View className="items-center flex-1">
              <Text className="text-2xl mt-4 mb-8 text-center font-primary-bold text-gray-900 dark:text-white">
                Select At Least 3 Interests
              </Text>

              <View className="flex-row flex-wrap justify-between w-full px-1">
                {interestOptions.map((item) => (
                  <AnimatedInterestCard
                    key={item.id}
                    item={item}
                    isDark={isDark}
                    isSelected={selectedInterests.includes(item.id)}
                    onPress={() => handleToggleInterest(item.id)}
                  />
                ))}
              </View>
            </View>
          )}

          {/* Footer Navigation */}
          <View className="mt-auto pt-6">
            <GlobalButton
              text={
                step === totalSteps ? "Finish Account Creation" : "Continue"
              }
              loading={onboardingLoading}
              onPress={handleNext}
              lessBorder
              isDisabled={isStepDisabled() as boolean}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const interestStyles = StyleSheet.create({
  cardContainer: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    overflow: "hidden",
  },
  touchableArea: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
});

const getPickerStyles = (isDark: boolean) => {
  const input = {
    fontSize: 14,
    paddingHorizontal: 16,
    paddingRight: 40,
    height: 48, // 50px container minus the border
    color: isDark ? "#FFFFFF" : "#111827",
  };

  return StyleSheet.create({
    inputIOS: input,
    inputAndroid: input,
    placeholder: { color: "#9CA3AF" },
  });
};

const styles = StyleSheet.create({
  iconContainer: {
    position: "absolute",
    right: 16,
    top: 16,
  },
});

export default Onboarding;
