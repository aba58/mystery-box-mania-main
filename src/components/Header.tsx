import { NavLink } from "./NavLink";
import { Button } from "./ui/button";
import { useWeb3 } from "@/contexts/Web3Context";
import { Wallet, Package, Home, ShoppingCart } from "lucide-react";

const Header = () => {
  const { account, balance, isConnected, connectWallet, disconnectWallet } = useWeb3();

  return (
    <header className="border-b border-border bg-card/50 backdrop-blur-xl sticky top-0 z-50">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-8">
            <NavLink to="/" className="flex items-center gap-2">
              <Package className="h-6 w-6 text-primary" />
              <span className="text-xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                BlindBox NFT
              </span>
            </NavLink>

            <nav className="hidden md:flex items-center gap-6">
              <NavLink
                to="/"
                className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
                activeClassName="text-foreground"
              >
                <Home className="h-4 w-4" />
                <span>Home</span>
              </NavLink>
              <NavLink
                to="/buy"
                className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
                activeClassName="text-foreground"
              >
                <ShoppingCart className="h-4 w-4" />
                <span>Buy Box</span>
              </NavLink>
              <NavLink
                to="/my-boxes"
                className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
                activeClassName="text-foreground"
              >
                <Package className="h-4 w-4" />
                <span>My Boxes</span>
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-4">
            {isConnected && balance && (
              <div className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-lg bg-muted">
                <span className="text-sm text-muted-foreground">Balance:</span>
                <span className="text-sm font-semibold">{parseFloat(balance).toFixed(4)} ETH</span>
              </div>
            )}

            {isConnected ? (
              <Button
                variant="outline"
                onClick={disconnectWallet}
                className="flex items-center gap-2"
              >
                <Wallet className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {account?.slice(0, 6)}...{account?.slice(-4)}
                </span>
              </Button>
            ) : (
              <Button
                onClick={connectWallet}
                className="flex items-center gap-2 bg-gradient-to-r from-primary to-secondary hover:opacity-90 transition-opacity"
              >
                <Wallet className="h-4 w-4" />
                <span>Connect Wallet</span>
              </Button>
            )}
          </div>
        </div>

        {/* Mobile Navigation */}
        <nav className="md:hidden flex items-center gap-4 mt-4 pt-4 border-t border-border">
          <NavLink
            to="/"
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            activeClassName="text-foreground"
          >
            <Home className="h-4 w-4" />
            <span>Home</span>
          </NavLink>
          <NavLink
            to="/buy"
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            activeClassName="text-foreground"
          >
            <ShoppingCart className="h-4 w-4" />
            <span>Buy</span>
          </NavLink>
          <NavLink
            to="/my-boxes"
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            activeClassName="text-foreground"
          >
            <Package className="h-4 w-4" />
            <span>My Boxes</span>
          </NavLink>
        </nav>
      </div>
    </header>
  );
};

export default Header;
