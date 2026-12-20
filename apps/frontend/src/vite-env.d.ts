// oxlint-disable-next-line typescript/consistent-type-definitions -- Vite の型に宣言をマージするため、type ではなく interface にする必要がある
interface ImportMetaEnv {
  readonly VITE_CLERK_PUBLISHABLE_KEY: string | undefined;
}
