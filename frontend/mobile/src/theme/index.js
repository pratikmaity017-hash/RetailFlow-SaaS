import { lightColors } from "./colors";
import spacing from "./spacing";
import typography from "./typography";
import radius from "./radius";

const theme = {
  colors: {
    ...lightColors,
    textPrimary: lightColors.text,
  },
  spacing,
  typography,
  radius,
};

export default theme;
