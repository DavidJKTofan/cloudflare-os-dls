/** Check the runtime-owned ID, not a location hint, caller argument, or stored setting. */
export function requireEuObject(context: { id: { readonly jurisdiction?: string } }): void {
  if (context.id.jurisdiction !== "eu") {
    throw new Error("This deployment requires an EU-jurisdiction Durable Object.");
  }
}
