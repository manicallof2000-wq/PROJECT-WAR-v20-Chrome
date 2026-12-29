# BANNA Currency Packs — Min1 / Nin2

Two Bedrock add-ons:
- **Min1**: behavior pack, six custom coin items, BANNA Bank block, per-player stored balances, deposit-all, withdraw-by-type and balance display.
- **Nin2**: resource pack and item atlas mappings.

## Currency rates requested
1 Netherite = 10 Diamond; 1 Diamond = 15 Emerald; 1 Gold = 20 Iron; 1 Iron = 10 Silver.

## Current implementation notes
The bank stores each coin denomination separately for each player. Deposit-all transfers all carried BANNA coins to that player's account. Withdraw returns the selected denomination. Conversion UI is not implemented in this initial source revision. In Nin2, coin icons currently reuse vanilla item textures as placeholders; bespoke polished coin artwork and the bank's custom block texture remain to be added and tested in-game.

Enable Beta APIs / Script API support if required by the installed Bedrock build. This source is not yet verified in Minecraft runtime.
