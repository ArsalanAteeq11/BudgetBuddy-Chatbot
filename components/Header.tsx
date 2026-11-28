import { Wallet } from "lucide-react";

export function Header() {
  return (
    <header className="header">
      <div className="header-inner">
        <div className="brand">
          <span className="logo">
            <Wallet size={22} aria-hidden />
          </span>
          <span className="brand-text">
            <strong>BudgetBuddy</strong>
            <small>Your Friendly Personal Budget Assistant</small>
          </span>
        </div>
        <span className="online" title="BudgetBuddy is ready to chat">
          <i aria-hidden /> Ready
        </span>
      </div>
    </header>
  );
}
