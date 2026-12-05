import { GoogleSignin } from "@react-native-google-signin/google-signin";

const WEB_CLIENT_ID =
  "377748889881-ir9gdmst4o4lkm2736oos6revisgnpsb.apps.googleusercontent.com";

GoogleSignin.configure({
  webClientId: WEB_CLIENT_ID,
  offlineAccess: false,
});

export async function getGoogleIdToken() {
  await GoogleSignin.signOut();

  await GoogleSignin.hasPlayServices({
    showPlayServicesUpdateDialog: true,
  });

  const response = await GoogleSignin.signIn();

  if (response.type !== "success") {
    return null;
  }

  const idToken = response.data?.idToken;

  if (!idToken) {
    throw new Error("Google did not return an ID token. Please try again.");
  }

  return idToken;
}
