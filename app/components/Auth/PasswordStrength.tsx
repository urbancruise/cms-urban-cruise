"use client";

interface PasswordStrengthProps {
  password: string;
}

function getPasswordStrength(password: string) {
  if (!password) return { score: 0, label: "Weak", color: "red", percentage: 0 };

  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) score++;

  if (score >= 6) return { score, label: "Strong", color: "green", percentage: 100 };
  if (score >= 4) return { score, label: "Good", color: "yellow", percentage: 70 };
  if (score >= 2) return { score, label: "Fair", color: "orange", percentage: 40 };
  return { score, label: "Weak", color: "red", percentage: 20 };
}

export default function PasswordStrength({ password }: PasswordStrengthProps) {
  const strength = getPasswordStrength(password);
  if (!password) return null;

  return (
    <div className="mt-2 space-y-1">
      <div className="flex items-center gap-2">
        <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full transition-all duration-500 ease-in-out"
            style={{
              width: `${strength.percentage}%`,
              backgroundColor:
                strength.color === "green"
                  ? "#22c55e"
                  : strength.color === "yellow"
                    ? "#eab308"
                    : strength.color === "orange"
                      ? "#f97316"
                      : "#ef4444",
            }}
          />
        </div>
        <span
          className="text-xs font-semibold min-w-[40px] text-right"
          style={{
            color:
              strength.color === "green"
                ? "#22c55e"
                : strength.color === "yellow"
                  ? "#eab308"
                  : strength.color === "orange"
                    ? "#f97316"
                    : "#ef4444",
          }}
        >
          {strength.label}
        </span>
      </div>

      <div className="mt-2 text-xs space-y-1">
        <div className="flex items-center gap-2">
          <span className={password.length >= 6 ? "text-green-500" : "text-slate-300"}>
            {password.length >= 6 ? "✅" : "⬜"}
          </span>
          <span className={password.length >= 6 ? "text-slate-700" : "text-slate-400"}>
            At least 6 characters
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={
              /[a-z]/.test(password) && /[A-Z]/.test(password)
                ? "text-green-500"
                : "text-slate-300"
            }
          >
            {/[a-z]/.test(password) && /[A-Z]/.test(password) ? "✅" : "⬜"}
          </span>
          <span
            className={
              /[a-z]/.test(password) && /[A-Z]/.test(password)
                ? "text-slate-700"
                : "text-slate-400"
            }
          >
            Uppercase & lowercase letters
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className={/[0-9]/.test(password) ? "text-green-500" : "text-slate-300"}>
            {/[0-9]/.test(password) ? "✅" : "⬜"}
          </span>
          <span className={/[0-9]/.test(password) ? "text-slate-700" : "text-slate-400"}>
            At least one number
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={
              /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)
                ? "text-green-500"
                : "text-slate-300"
            }
          >
            {/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password) ? "✅" : "⬜"}
          </span>
          <span
            className={
              /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)
                ? "text-slate-700"
                : "text-slate-400"
            }
          >
            At least one special character (!@#$%^&*)
          </span>
        </div>
      </div>
    </div>
  );
}
