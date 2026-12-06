import { authRequest } from './accountAuth';

function toBuffer(value: string) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(normalized + '='.repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, char => char.charCodeAt(0)).buffer;
}

function fromBuffer(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let index = 0; index < bytes.length; index += 1) binary += String.fromCharCode(bytes[index]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function creationOptions(options: Record<string, unknown>) {
  const value = options as {
    challenge: string;
    user: { id: string };
    excludeCredentials?: Array<{ id: string }>;
  };
  return {
    ...value,
    challenge: toBuffer(value.challenge),
    user: { ...value.user, id: toBuffer(value.user.id) },
    excludeCredentials: (value.excludeCredentials ?? []).map(item => ({ ...item, id: toBuffer(item.id) })),
  } as PublicKeyCredentialCreationOptions;
}

function requestOptions(options: Record<string, unknown>) {
  const value = options as {
    challenge: string;
    allowCredentials?: Array<{ id: string }>;
  };
  return {
    ...value,
    challenge: toBuffer(value.challenge),
    allowCredentials: (value.allowCredentials ?? []).map(item => ({ ...item, id: toBuffer(item.id) })),
  } as PublicKeyCredentialRequestOptions;
}

function registrationJSON(credential: PublicKeyCredential) {
  const response = credential.response as AuthenticatorAttestationResponse;
  return {
    id: credential.id,
    rawId: fromBuffer(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment,
    clientExtensionResults: credential.getClientExtensionResults(),
    response: {
      clientDataJSON: fromBuffer(response.clientDataJSON),
      attestationObject: fromBuffer(response.attestationObject),
      transports: response.getTransports(),
    },
  };
}

function authenticationJSON(credential: PublicKeyCredential) {
  const response = credential.response as AuthenticatorAssertionResponse;
  return {
    id: credential.id,
    rawId: fromBuffer(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment,
    clientExtensionResults: credential.getClientExtensionResults(),
    response: {
      clientDataJSON: fromBuffer(response.clientDataJSON),
      authenticatorData: fromBuffer(response.authenticatorData),
      signature: fromBuffer(response.signature),
      userHandle: response.userHandle ? fromBuffer(response.userHandle) : null,
    },
  };
}

export async function registerAccountPasskey(csrf: string, nickname: string) {
  const options = await authRequest<{ state: string; publicKey: Record<string, unknown> }>(
    '/passkeys/register/options', { method: 'POST', body: {}, csrf },
  );
  const credential = await navigator.credentials.create({ publicKey: creationOptions(options.publicKey) });
  if (!(credential instanceof PublicKeyCredential)) throw new Error('Устройство не вернуло passkey');
  return authRequest('/passkeys/register/verify', {
    method: 'POST', csrf,
    body: { state: options.state, credential: registrationJSON(credential), nickname },
  });
}

export async function loginAccountPasskey(preauthToken: string) {
  const common = { preauth_token: preauthToken, next: '/account', admin_only: false };
  const options = await authRequest<{ state: string; publicKey: Record<string, unknown> }>(
    '/passkeys/login/options', { method: 'POST', body: common },
  );
  const credential = await navigator.credentials.get({ publicKey: requestOptions(options.publicKey) });
  if (!(credential instanceof PublicKeyCredential)) throw new Error('Устройство не вернуло passkey');
  return authRequest<{ redirect: string }>('/passkeys/login/verify', {
    method: 'POST', body: { ...common, state: options.state, credential: authenticationJSON(credential) },
  });
}

export function deleteAccountPasskey(csrf: string, credentialId: string, currentPassword: string) {
  return authRequest('/passkeys/delete', {
    method: 'POST', csrf, body: { credential_id: credentialId, current_password: currentPassword },
  });
}
