export interface GoogleSignupRequestDto {
  tempToken: string;
  name: string;
  phoneNumber?: string;
  birthDate: string;
}

export interface GoogleLoginRequestDto {
  tempToken: string;
}

export interface GoogleCallbackRedirectQueryParamsDto {
  tempToken?: string;
  signupRequired?: string;
  connectedToLocal?: string;
  email?: string;
  name?: string;
  profileImageUrl?: string;
  error?: string;
  errorCode?: string;
}
