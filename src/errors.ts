export class BlockchainIqError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "BlockchainIqError";
    this.code = code;
  }
}

export class PaymentGuardError extends BlockchainIqError {
  constructor(message: string) {
    super("payment_guard", message);
    this.name = "PaymentGuardError";
  }
}

export class UnexpectedStatusError extends BlockchainIqError {
  readonly status: number;
  constructor(status: number, url: string, detail?: string) {
    super(
      "unexpected_status",
      `Unexpected HTTP ${status} from ${url}${detail ? `: ${detail}` : ""}`,
    );
    this.name = "UnexpectedStatusError";
    this.status = status;
  }
}

export class RedirectRefusedError extends BlockchainIqError {
  readonly status: number;
  readonly location: string | null;
  constructor(status: number, url: string, location: string | null) {
    super(
      "redirect_refused",
      `Refusing HTTP ${status} redirect on ${url}` +
        (location ? ` to ${location}` : ""),
    );
    this.name = "RedirectRefusedError";
    this.status = status;
    this.location = location;
  }
}

export class ConfigError extends BlockchainIqError {
  constructor(message: string) {
    super("config", message);
    this.name = "ConfigError";
  }
}
