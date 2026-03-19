import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ConsultaTab from "@/components/loterica/ConsultaTab";

describe("ConsultaTab", () => {
  it("renders endereco e contato em campos multiline para exibir o texto completo", () => {
    const form = {
      nome_loterica: "Casa Lotérica Centro",
      endereco: "Avenida das Palmeiras, 1450, Loja 12, Centro Empresarial Bloco B, Bairro Jardim Primavera",
      contato: "Maria Fernanda Silva - (61) 99999-9999 / Joao Pedro Souza - (61) 98888-8888",
      raw_data: {},
    };

    render(<ConsultaTab form={form} setForm={vi.fn()} />);

    const enderecoField = screen.getByLabelText("Endereço");
    const contatoField = screen.getByLabelText("Contato");
    const nomeField = screen.getByLabelText("Nome");

    expect(enderecoField.tagName).toBe("TEXTAREA");
    expect(contatoField.tagName).toBe("TEXTAREA");
    expect(nomeField.tagName).toBe("INPUT");
    expect(enderecoField).toHaveValue(form.endereco);
    expect(contatoField).toHaveValue(form.contato);
  });
});
